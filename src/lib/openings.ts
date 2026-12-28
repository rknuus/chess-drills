import { loadOpening, type Opening } from './content';
import { loadWalks, type Walk } from './phases';
import { loadPlans, type PlanPosition } from './plans';

export interface Course extends Opening { walks: Walk[]; plans: PlanPosition[] }

/** Every file openings/<id>.pgn is an opening. openings/phases/ and openings/plans/ hold more under the same name. */
export function loadOpenings(files: Record<string, string>): Course[] {
  return Object.entries(files).flatMap(([path, pgn]) => {
    const id = /^openings\/([^/]+)\.pgn$/.exec(path)?.[1];
    if (!id) return [];
    const opening = loadOpening(id, pgn);
    const plans = files[`openings/plans/${id}.pgn`];
    const phases = files[`openings/phases/${id}.pgn`];
    return [{ ...opening, walks: phases ? loadWalks(phases, opening.side) : [], plans: plans ? loadPlans(plans, opening.side) : [] }];
  });
}
