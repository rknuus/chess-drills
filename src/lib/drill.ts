import { goodMoves, type Drill, type Side, type TreeNode } from './content';

const isTask = (drill: Drill, side: Side, node: TreeNode): boolean =>
  node.turn === side && node.moveNumber >= drill.trainFrom && goodMoves(node).length > 0;

/** Moves that a drill follows: every reply of the opponent, only good moves of the trainee. */
export const branches = (node: TreeNode, side: Side): TreeNode[] =>
  node.turn === side ? goodMoves(node) : node.children;

/** Number of positions still to be solved below (and including) a node. */
export function countPending(drill: Drill, side: Side, node: TreeNode, pending: Set<string>): number {
  const keys = new Set<string>();
  const visit = (n: TreeNode) => {
    if (isTask(drill, side, n) && pending.has(n.key)) keys.add(n.key);
    branches(n, side).forEach(visit);
  };
  visit(node);
  return keys.size;
}

/** First position in the drill that still has to be solved. Solved moves before it are skipped. */
export function nextStart(drill: Drill, side: Side, pending: Set<string>): TreeNode | null {
  const search = (n: TreeNode): TreeNode | null => {
    if (isTask(drill, side, n) && pending.has(n.key)) return n;
    for (const c of branches(n, side)) {
      const found = search(c);
      if (found) return found;
    }
    return null;
  };
  return search(drill.root);
}

/** The reply that leads to most unsolved positions. Null at the end of a line. */
export function chooseReply(drill: Drill, side: Side, node: TreeNode, pending: Set<string>): TreeNode | null {
  let best: TreeNode | null = null;
  let most = -1;
  for (const c of node.children) {
    const n = countPending(drill, side, c, pending);
    if (n > most) { best = c; most = n; }
  }
  return best;
}

/** Notation of all moves up to a node, for example "1.d4 Nf6 2.g4". */
export function movesTo(node: TreeNode): string {
  const parts: string[] = [];
  for (let n: TreeNode | null = node; n?.parent; n = n.parent)
    parts.unshift(n.parent.turn === 'white' ? `${n.parent.moveNumber}.${n.san}` : n.san);
  return parts.join(' ');
}
