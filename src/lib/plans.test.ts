import { describe, expect, it } from 'vitest';
import { goodMoves, judge, sanOf } from './content';
import { movesTo } from './drill';
import { bundled } from './bundled';
import { loadOpenings } from './openings';

const openings = loadOpenings(bundled!);

describe.each(openings.filter(o => o.plans.length).map(o => [o.name, o] as const))('%s: plans', (_, o) => {
  it('asks a complete question in every position', () => {
    for (const p of o.plans) {
      expect(p.options.filter(x => x.right).length, p.title).toBe(1);
      expect(p.options.length, p.title).toBeGreaterThanOrEqual(3);
      for (const x of p.options) expect(x.text, p.title).not.toBe('');
      for (const x of p.options) if (!x.right) expect(x.reason, `${p.title}: ${x.text}`).not.toBe('');
      expect(p.why, p.title).not.toBe('');
      for (const a of p.arrows) for (const square of a) expect(square, p.title).toMatch(/^[a-h][1-8]$/);
    }
  });

  it('has different positions', () => {
    expect(new Set(o.plans.map(p => p.start.key)).size).toBe(o.plans.length);
  });

  it('has at least one key move, each with a hint that does not give it away', () => {
    for (const p of o.plans) {
      expect(goodMoves(p.start).length, p.title).toBeGreaterThan(0);
      for (let node = p.start; node && goodMoves(node).length; node = goodMoves(node)[0]!.children[0]!) {
        const [main, ...others] = goodMoves(node);
        expect(main!.hint, movesTo(main!)).not.toBe('');
        for (const m of [main!, ...others]) {
          expect(main!.hint.includes(m.san.replace(/[+#]$/, '')), `${movesTo(m)} | ${main!.hint}`).toBe(false);
          expect(main!.hint.includes(m.squares![1]), `${movesTo(m)} | ${main!.hint}`).toBe(false);
          expect(sanOf(node.fen, ...m.squares!)).toBe(m.san);
          // The drills must not call a key move a mistake.
          expect(judge(o, node, m.san).quality, movesTo(m)).not.toBe('bad');
        }
      }
    }
  });
});
