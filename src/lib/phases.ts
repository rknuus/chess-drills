import { findTurn, loadLine, parseArrows, type Side, type TreeNode } from './content';

export interface Step {
  /** Move of the opponent that is shown first. */
  reply: TreeNode | null;
  node: TreeNode;
  text: string;
}

export interface Phase {
  title: string;
  goal: string;
  /** How to see that the phase is finished. */
  done: string;
  arrows: [string, string][];
  start: TreeNode;
  steps: Step[];
}

export const phaseKey = (p: Phase): string => `phase ${p.title}`;

/** Every game in a phase file is one phase: moves up to PhaseFrom, then the moves that are explained. */
export function loadPhases(pgn: string, side: Side): Phase[] {
  return loadLine(pgn).map(({ headers, root }) => {
    const title = headers.get('Phase') ?? '';
    const start = findTurn(root, side, Number(headers.get('PhaseFrom')));
    if (!start) throw new Error(`Phase "${title}": move ${headers.get('PhaseFrom')} not found`);
    const steps: Step[] = [];
    let reply: TreeNode | null = null;
    for (let n = start.children[0]; n; n = n.children[0]) {
      if (n.turn === side) reply = n;
      else { steps.push({ reply, node: n, text: n.note }); reply = null; }
    }
    return {
      title, start, steps, goal: headers.get('Goal') ?? '', done: headers.get('Done') ?? '',
      arrows: parseArrows(headers.get('Arrows')),
    };
  });
}
