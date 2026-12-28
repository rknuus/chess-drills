import { expect, it } from 'vitest';
import { bundled } from './bundled';
import { loadOpenings } from './openings';

it('loads the same drills after a trip through a drill file', () => {
  const again = loadOpenings(JSON.parse(JSON.stringify(bundled)) as Record<string, string>);
  expect(again.map(o => [o.id, o.positions.length, o.plans.length])).toEqual(loadOpenings(bundled!).map(o => [o.id, o.positions.length, o.plans.length]));
});

it('ignores files that are not openings', () => {
  expect(loadOpenings({ 'openings/plans/x.pgn': '*', 'endgames/rook.pgn': '*' })).toEqual([]);
});
