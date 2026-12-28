import { describe, expect, it } from 'vitest';
import { bundled } from './bundled';
import { judge } from './content';
import { movesTo } from './drill';
import { loadOpenings } from './openings';

describe.each(loadOpenings(bundled!).map(o => [o.name, o] as const))('%s: phases', (_, o) => {
  it('explains every phase and every move', () => {
    expect(o.phases.length).toBeGreaterThan(0);
    expect(new Set(o.phases.map(p => p.title)).size).toBe(o.phases.length);
    for (const p of o.phases) {
      expect(p.goal && p.done, p.title).not.toBe('');
      expect(p.steps.length, p.title).toBeGreaterThan(0);
      for (const s of p.steps) expect(s.text, movesTo(s.node)).not.toBe('');
      for (const a of p.arrows) for (const square of a) expect(square, p.title).toMatch(/^[a-h][1-8]$/);
    }
  });

  it('shows the same moves as the drills', () => {
    for (const p of o.phases) for (const s of p.steps) {
      // Positions that no drill covers are fine.
      const trained = [...(o.known.get(s.node.parent!.key)?.values() ?? [])].some(m => m.quality === 'good');
      if (trained) expect(judge(o, s.node.parent!, s.node.san).quality, `${p.title}: ${movesTo(s.node)}`).toBe('good');
    }
  });
});
