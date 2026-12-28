import { Chess, normalizeMove } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { parsePgn, type ChildNode, type Node, type PgnNodeData } from 'chessops/pgn';
import { makeSan, parseSan } from 'chessops/san';
import type { Move, NormalMove, Square } from 'chessops/types';
import { makeSquare, parseSquare } from 'chessops/util';

export type Side = 'white' | 'black';
/** good = the move to learn, playable = fine but not trained, bad = marked as a mistake */
export type Quality = 'good' | 'playable' | 'bad';

export interface TreeNode {
  /** Position after `san`. */
  fen: string;
  key: string;
  turn: Side;
  moveNumber: number;
  san: string;
  /** Squares of the move as shown on the board, for highlighting. */
  squares: [string, string] | null;
  quality: Quality;
  hint: string;
  note: string;
  parent: TreeNode | null;
  children: TreeNode[];
}

export interface Drill {
  id: string;
  name: string;
  root: TreeNode;
  trainFrom: number;
  /** Nodes where the trainee has to find a move, one per distinct position. */
  positions: TreeNode[];
}

export interface Opening {
  id: string;
  name: string;
  side: Side;
  drills: Drill[];
  /** All known moves of the trainee per position, over all drills. */
  known: Map<string, Map<string, TreeNode>>;
  positions: TreeNode[];
}

const isNormal = (m: Move): m is NormalMove => 'from' in m;

export const positionOf = (fen: string): Chess => Chess.fromSetup(parseFen(fen).unwrap()).unwrap();

export function positionKey(pos: Chess): string {
  return makeFen(pos.toSetup(), { epd: true });
}

function readComments(comments: string[] | undefined): { hint: string; note: string } {
  const text = (comments ?? []).join(' ').replace(/\s+/g, ' ').trim();
  const [head = '', ...rest] = text.split(/\bNote:\s*/);
  const hint = head.includes('Hint:') ? head.replace(/^.*?Hint:\s*/, '').trim() : '';
  const note = rest.join(' ').trim() || (head.includes('Hint:') ? '' : head.trim());
  return { hint, note };
}

function makeNode(pos: Chess, parent: TreeNode | null, san = '', squares: [string, string] | null = null): TreeNode {
  return {
    fen: makeFen(pos.toSetup()), key: positionKey(pos), turn: pos.turn, moveNumber: pos.fullmoves,
    san, squares, quality: 'good', hint: '', note: '', parent, children: [],
  };
}

/** Squares as a player sees them: castling is king to c/g, not king takes rook. */
function shownSquares(pos: Chess, move: NormalMove, san: string): [string, string] {
  let to: Square = move.to;
  if (san.startsWith('O-O')) to = parseSquare(`${san.startsWith('O-O-O') ? 'c' : 'g'}${pos.turn === 'white' ? 1 : 8}`)!;
  return [makeSquare(move.from), makeSquare(to)];
}

function merge(target: TreeNode, pos: Chess, source: Node<PgnNodeData>, where: string): void {
  for (const child of source.children as ChildNode<PgnNodeData>[]) {
    const move = parseSan(pos, child.data.san);
    if (!move || !isNormal(move)) throw new Error(`${where}: illegal move ${child.data.san} in ${target.fen}`);
    const san = makeSan(pos, move);
    const next = pos.clone();
    next.play(move);
    let node = target.children.find(c => c.san === san);
    if (!node) {
      node = makeNode(next, target, san, shownSquares(pos, move, san));
      target.children.push(node);
    }
    const { hint, note } = readComments(child.data.comments);
    if (hint) node.hint = hint;
    if (note) node.note = note;
    const nags = child.data.nags ?? [];
    if (nags.some(n => n === 2 || n === 4 || n === 6)) node.quality = 'bad';
    else if (nags.includes(5)) node.quality = 'playable';
    merge(node, next, child, where);
  }
}

export function walk(node: TreeNode, visit: (n: TreeNode) => void): void {
  visit(node);
  node.children.forEach(c => walk(c, visit));
}

export const goodMoves = (node: TreeNode): TreeNode[] => node.children.filter(c => c.quality === 'good');

export function loadOpening(id: string, pgn: string): Opening {
  const drills = new Map<string, Drill>();
  let name = id;
  let side: Side = 'white';
  for (const game of parsePgn(pgn)) {
    const drillName = game.headers.get('Drill');
    if (!drillName) continue;
    name = game.headers.get('Event') ?? name;
    side = game.headers.get('Side') === 'black' ? 'black' : 'white';
    let drill = drills.get(drillName);
    if (!drill) {
      drill = {
        id: `${id}/${drillName}`, name: drillName, root: makeNode(Chess.default(), null),
        trainFrom: Number(game.headers.get('TrainFrom') ?? 1), positions: [],
      };
      drills.set(drillName, drill);
    }
    merge(drill.root, Chess.default(), game.moves, `${id}, ${drillName}`);
  }

  const known: Opening['known'] = new Map();
  const all = new Map<string, TreeNode>();
  for (const drill of drills.values()) {
    const own = new Set<string>();
    walk(drill.root, node => {
      if (node.turn !== side) return;
      for (const child of node.children) {
        const moves = known.get(node.key) ?? new Map<string, TreeNode>();
        const earlier = moves.get(child.san);
        // A move with an explanation wins over a bare repetition in another drill.
        if (!earlier || (!earlier.note && child.note)) moves.set(child.san, child);
        known.set(node.key, moves);
      }
      if (node.moveNumber < drill.trainFrom || !goodMoves(node).length || own.has(node.key)) return;
      own.add(node.key);
      drill.positions.push(node);
      if (!all.has(node.key)) all.set(node.key, node);
    });
  }
  return { id, name, side, drills: [...drills.values()], known, positions: [...all.values()] };
}

/** Reads every game as a tree of its own, for files that are not organised in drills. */
export function loadLine(pgn: string): { headers: Map<string, string>; root: TreeNode }[] {
  return parsePgn(pgn).map((game, i) => {
    const root = makeNode(Chess.default(), null);
    merge(root, Chess.default(), game.moves, `game ${i + 1}`);
    return { headers: game.headers, root };
  });
}

/** First position on the main line where `side` has to make this move. */
export function findTurn(root: TreeNode, side: Side, moveNumber: number): TreeNode | undefined {
  let node: TreeNode | undefined = root;
  while (node && !(node.turn === side && node.moveNumber === moveNumber)) node = node.children[0];
  return node;
}

/** Reads arrows from a header, for example "h2h3 d2h6". */
export const parseArrows = (text: string | undefined): [string, string][] =>
  (text ?? '').split(' ').filter(Boolean).map(a => [a.slice(0, 2), a.slice(2, 4)]);

export interface Judgement {
  quality: Quality | 'unknown';
  san: string;
  note: string;
}

/** Judges a move in a position, over everything the opening knows. */
export function judge(opening: Opening, node: TreeNode, san: string): Judgement {
  const move = opening.known.get(node.key)?.get(san);
  return move ? { quality: move.quality, san, note: move.note } : { quality: 'unknown', san, note: '' };
}

/** Turns a move made on the board into notation. */
export function sanOf(fen: string, from: string, to: string): string | null {
  const pos = positionOf(fen);
  const f = parseSquare(from), t = parseSquare(to);
  if (f === undefined || t === undefined) return null;
  const piece = pos.board.get(f);
  const last = t >= 56 || t < 8;
  const move: NormalMove = { from: f, to: t, ...(piece?.role === 'pawn' && last ? { promotion: 'queen' as const } : {}) };
  const normal = normalizeMove(pos, move);
  return pos.isLegal(normal) ? makeSan(pos, normal) : null;
}
