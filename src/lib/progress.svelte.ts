export interface Stat { right: number; wrong: number; streak: number; solved: boolean }
export interface SprintResult { date: string; score: number; scope: string }
interface Data { version: 1; stats: Record<string, Stat>; sprints: SprintResult[] }

const STORAGE = 'chess-drills';
/** The app had this name at first. Progress saved then is still read. */
const OLD_STORAGE = 'opening-trainer';
const empty = (): Data => ({ version: 1, stats: {}, sprints: [] });

function isData(x: unknown): x is Data {
  const d = x as Data;
  return !!d && d.version === 1 && typeof d.stats === 'object' && d.stats !== null && Array.isArray(d.sprints)
    && Object.values(d.stats).every(s => typeof s?.right === 'number' && typeof s.wrong === 'number' && typeof s.solved === 'boolean');
}

function read(): Data {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(STORAGE) ?? localStorage.getItem(OLD_STORAGE) ?? 'null');
    return isData(x) ? x : empty();
  } catch { return empty(); }
}

export const progress = $state({ data: read() });

function save(): void { localStorage.setItem(STORAGE, JSON.stringify(progress.data)); }

export const id = (opening: string, key: string): string => `${opening}|${key}`;
export const isSolved = (opening: string, key: string): boolean => progress.data.stats[id(opening, key)]?.solved ?? false;

/** Records the first answer to a position. `clean` = right at once and without help. */
export function record(opening: string, key: string, clean: boolean): void {
  const k = id(opening, key);
  const s = progress.data.stats[k] ?? { right: 0, wrong: 0, streak: 0, solved: false };
  progress.data.stats[k] = clean
    ? { right: s.right + 1, wrong: s.wrong, streak: s.streak + 1, solved: true }
    : { right: s.right, wrong: s.wrong + 1, streak: 0, solved: false };
  save();
}

/** How often a position should come up: more after mistakes, less after a series of right answers. */
export function weight(s: Stat | undefined): number {
  if (!s) return 2;
  return s.streak === 0 ? 5 : Math.max(0.5, 3 - s.streak);
}

export function addSprint(r: SprintResult): void {
  progress.data.sprints = [...progress.data.sprints, r].slice(-200);
  save();
}

export const best = (scope: string): number =>
  progress.data.sprints.filter(s => s.scope === scope).reduce((m, s) => Math.max(m, s.score), 0);

export const exportJson = (): string => JSON.stringify(progress.data, null, 1);

export function importJson(text: string): boolean {
  try {
    const x: unknown = JSON.parse(text);
    if (!isData(x)) return false;
    progress.data = x;
    save();
    return true;
  } catch { return false; }
}
