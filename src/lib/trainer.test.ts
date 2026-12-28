import { describe, expect, it } from 'vitest';
import { goodMoves, judge, sanOf, walk } from './content';
import { chooseReply, movesTo, nextStart } from './drill';
import { bundled } from './bundled';
import { loadOpenings } from './openings';

const openings = loadOpenings(bundled!);

describe.each(openings.map(o => [o.name, o] as const))('%s', (_, o) => {
  it('has drills with positions', () => {
    expect(o.drills.length).toBeGreaterThan(0);
    for (const d of o.drills) expect(d.positions.length, d.name).toBeGreaterThan(0);
  });

  it('has a hint for every trained move that does not give it away', () => {
    for (const d of o.drills) for (const p of d.positions) for (const m of goodMoves(p)) {
      const where = `${d.name}: ${movesTo(m)}`;
      expect(m.hint, where).not.toBe('');
      expect(m.hint.includes(m.san.replace(/[+#]$/, '')), `${where} | ${m.hint}`).toBe(false);
      expect(m.hint.includes(m.squares![1]), `${where} | ${m.hint}`).toBe(false);
    }
  });

  it('never calls a trained move a mistake in another drill', () => {
    for (const d of o.drills) for (const p of d.positions) for (const m of goodMoves(p))
      expect(judge(o, p, m.san).quality, `${d.name}: ${movesTo(m)}`).toBe('good');
  });

  it('accepts trained moves as they are made on the board', () => {
    for (const p of o.positions) for (const m of goodMoves(p)) expect(sanOf(p.fen, ...m.squares!)).toBe(m.san);
  });

  it('can solve every drill to 100%', () => {
    for (const d of o.drills) {
      const pending = new Set(d.positions.map(p => p.key));
      for (let round = 0; pending.size; round++) {
        expect(round, d.name).toBeLessThan(200);
        let node = nextStart(d, o.side, pending);
        expect(node, d.name).not.toBeNull();
        while (node && goodMoves(node).length) {
          pending.delete(node.key);
          node = chooseReply(d, o.side, goodMoves(node)[0]!, pending);
        }
      }
      expect(nextStart(d, o.side, pending)).toBeNull();
    }
  });

  it('ends every line with a move of the trainee', () => {
    for (const d of o.drills) walk(d.root, n => { if (!n.children.length) expect(n.turn, `${d.name}: ${movesTo(n)}`).not.toBe(o.side); });
  });
});
