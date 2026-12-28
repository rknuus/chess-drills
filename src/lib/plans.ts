import { findTurn, loadLine, parseArrows, type Side, type TreeNode } from './content';

export interface PlanOption { text: string; reason: string; right: boolean }

export interface PlanPosition {
  /** Position in which the plan has to be found. */
  start: TreeNode;
  title: string;
  options: PlanOption[];
  /** Explanation shown at the end. */
  why: string;
  /** Pairs of squares, drawn on the start position. */
  arrows: [string, string][];
  /** Where the position comes from. */
  source: string;
}

export const planKey = (p: PlanPosition): string => `plan ${p.start.key}`;

const split = (text: string, right: boolean): PlanOption => {
  const [option = '', reason = ''] = text.split('|').map(s => s.trim());
  return { text: option, reason, right };
};

/** Every game in a plan file is one position: moves up to PlanFrom, then the key moves of the plan. */
export function loadPlans(pgn: string, side: Side): PlanPosition[] {
  return loadLine(pgn).map(({ headers, root }) => {
    const title = headers.get('Plan') ?? '';
    const from = Number(headers.get('PlanFrom'));
    const start = findTurn(root, side, from);
    if (!start) throw new Error(`Plan "${title}": move ${from} not found`);
    const wrong = ['Wrong1', 'Wrong2', 'Wrong3'].flatMap(h => headers.get(h) ?? []);
    return {
      start, title,
      options: [split(headers.get('Right') ?? '', true), ...wrong.map(w => split(w, false))],
      why: headers.get('Why') ?? '',
      arrows: parseArrows(headers.get('Arrows')),
      source: headers.get('Source') ?? '',
    };
  });
}

/** Name of the plan drill of an opening in the saved runs. */
export const plansId = (opening: string): string => `${opening}|plans`;
