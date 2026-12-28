import { bundled } from './bundled';
import { loadOpenings, type Course } from './openings';

/** A drill file: all PGN files of content/ in one JSON file. */
interface Pack { format: 'chess-drills'; version: 1; created: string; files: Record<string, string> }

const STORAGE = 'chess-drills-content';

function parse(text: string | null): Pack | null {
  try {
    const p = JSON.parse(text ?? 'null') as Pack | null;
    return p?.format === 'chess-drills' && p.version === 1 && typeof p.files === 'object' && p.files !== null
      && Object.values(p.files).every(f => typeof f === 'string') ? p : null;
  } catch { return null; }
}

function stored(): Course[] {
  try { return loadOpenings(parse(localStorage.getItem(STORAGE))?.files ?? {}); }
  catch { return []; }
}

/** True in the Mac version, which has the drills built in. */
export const builtIn = bundled !== null;
let current = $state.raw<Course[]>(bundled ? loadOpenings(bundled) : stored());
export const courses = (): Course[] => current;

export const packJson = (): string =>
  JSON.stringify({ format: 'chess-drills', version: 1, created: new Date().toISOString(), files: bundled ?? {} } satisfies Pack);

export const isPack = (text: string): boolean => parse(text) !== null;

/** Checks a drill file completely before it replaces the old one. Returns a message for the user. */
export function loadPack(text: string): string {
  const pack = parse(text);
  if (!pack) return 'This is not a drill file. Nothing was changed.';
  try {
    const next = loadOpenings(pack.files);
    if (!next.some(o => o.positions.length)) return 'The file contains no drills. Nothing was changed.';
    localStorage.setItem(STORAGE, text);
    current = next;
    return `Loaded: ${next.map(o => o.name).join(', ')}.`;
  } catch (e) {
    return `The file could not be loaded. Nothing was changed. (${e instanceof Error ? e.message : String(e)})`;
  }
}
