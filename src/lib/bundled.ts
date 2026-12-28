// The local version contains the drills in content/, or the example if there are none.
// The web version is built without drills, see vite.config.ts.
const own = import.meta.glob<string>('../../content/**/*.pgn', { query: '?raw', import: 'default', eager: true });
const example = import.meta.glob<string>('../../example/**/*.pgn', { query: '?raw', import: 'default', eager: true });

export const bundled: Record<string, string> | null = Object.fromEntries(
  Object.entries(Object.keys(own).length ? own : example).map(([path, pgn]) => [path.replace(/^(\.\.\/)+(content|example)\//, ''), pgn]));
