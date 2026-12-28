import { describe, expect, it } from 'vitest';
import { bundled } from './bundled';
import { judge } from './content';
import { movesTo } from './drill';
import { loadOpenings } from './openings';

describe.each(loadOpenings(bundled!).map(o => [o.name, o] as const))('%s: walkthroughs', (_, o) => {
  const phases = o.walks.flatMap(w => w.phases);

  it('plays one game from the first move, without jumps', () => {
    for (const w of o.walks) {
      expect(w.phases[0]!.start.parent, `${w.title} starts at move 1`).toBeNull();
      w.phases.slice(1).forEach((p, i) => {
        expect(movesTo(p.start), `${w.title}: ${p.title}`).toBe(movesTo(w.phases[i]!.steps.at(-1)!.node));
      });
    }
  });

  it('explains every phase and every move', () => {
    expect(o.walks.length).toBeGreaterThan(0);
    for (const w of o.walks) expect(new Set(w.phases.map(p => p.title)).size, w.title).toBe(w.phases.length);
    for (const p of phases) {
      expect(p.goal, p.title).not.toBe('');
      expect(p.steps.length, p.title).toBeGreaterThan(0);
      for (const s of p.steps) expect(s.text, movesTo(s.node)).not.toBe('');
      for (const a of p.arrows) for (const square of a) expect(square, p.title).toMatch(/^[a-h][1-8]$/);
    }
  });

  it('shows the same moves as the drills', () => {
    for (const p of phases) for (const s of p.steps) {
      // Positions that no drill covers are fine.
      const trained = [...(o.known.get(s.node.parent!.key)?.values() ?? [])].some(m => m.quality === 'good');
      if (trained) expect(judge(o, s.node.parent!, s.node.san).quality, `${p.title}: ${movesTo(s.node)}`).toBe('good');
    }
  });
});
