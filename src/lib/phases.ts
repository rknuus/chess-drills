import { findTurn, loadLine, parseArrows, type Side, type TreeNode } from './content';

export interface Step {
  /** Move of the opponent that is shown first. */
  reply: TreeNode | null;
  node: TreeNode;
  text: string;
}

export interface Phase {
  /** Name of the walkthrough this phase belongs to. */
  walk: string;
  title: string;
  goal: string;
  /** How to see that the phase is finished. Can be empty. */
  done: string;
  arrows: [string, string][];
  start: TreeNode;
  steps: Step[];
}

/** One game from the first move. Every phase continues where the last one ended. */
export interface Walk { title: string; phases: Phase[] }

export const phaseKey = (p: Phase): string => `walk ${p.walk}: ${p.title}`;

/** Every game in a phase file is one phase: moves up to PhaseFrom, then the moves that are explained. */
export function loadWalks(pgn: string, side: Side): Walk[] {
  const walks = new Map<string, Walk>();
  for (const p of loadPhases(pgn, side)) {
    const walk = walks.get(p.walk) ?? { title: p.walk, phases: [] };
    walk.phases.push(p);
    walks.set(p.walk, walk);
  }
  return [...walks.values()];
}

function loadPhases(pgn: string, side: Side): Phase[] {
  return loadLine(pgn).map(({ headers, root }) => {
    const title = headers.get('Phase') ?? '';
    const turn = findTurn(root, side, Number(headers.get('PhaseFrom')));
    if (!turn) throw new Error(`Phase "${title}": move ${headers.get('PhaseFrom')} not found`);
    // Start before the opponent's reply, so that this is the last position of the phase before.
    const start = turn.parent ?? turn;
    const steps: Step[] = [];
    let reply: TreeNode | null = null;
    for (let n = start.children[0]; n; n = n.children[0]) {
      if (n.turn === side) reply = n;
      else { steps.push({ reply, node: n, text: n.note }); reply = null; }
    }
    return {
      walk: headers.get('Walk') ?? 'Main line', title, start, steps, goal: headers.get('Goal') ?? '', done: headers.get('Done') ?? '',
      arrows: parseArrows(headers.get('Arrows')),
    };
  });
}
