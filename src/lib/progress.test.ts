import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
const { answer, exportJson, importJson, percent, progress, restart, runView } = await import('./progress.svelte');
const keys = ['a', 'b', 'c'];

describe('runs', () => {
  beforeEach(() => { progress.data = { version: 1, stats: {}, sprints: [] }; });

  it('counts only the first answer to a position', () => {
    answer('d', 'a', false); answer('d', 'a', true); answer('d', 'b', true); answer('d', 'b', false);
    expect(runView('d', keys)).toEqual({ right: 1, wrong: 1, best: 1 });
  });
  it('keeps the best run after a restart', () => {
    for (const k of keys) answer('d', k, true);
    restart('d');
    expect(runView('d', keys)).toEqual({ right: 0, wrong: 0, best: 3 });
    answer('d', 'a', false);
    expect(runView('d', keys).best).toBe(3);
  });
  it('never adds up several runs to 100%', () => {
    answer('d', 'a', true); answer('d', 'b', false); answer('d', 'c', true);
    restart('d');
    answer('d', 'a', false); answer('d', 'b', true); answer('d', 'c', true);
    expect(runView('d', keys).best).toBe(2);
    expect(percent(2, 3)).toBe(66);
    expect(percent(299, 300)).toBe(99);
  });
  it('saves runs and still reads files without them', () => {
    answer('d', 'a', true);
    const file = exportJson();
    expect(importJson('{"version":1,"stats":{},"sprints":[]}')).toBe(true);
    expect(runView('d', keys).best).toBe(0);
    expect(importJson('{"version":1,"stats":{},"sprints":[],"runs":{"d":{}}}')).toBe(false);
    expect(importJson(file)).toBe(true);
    expect(runView('d', keys).best).toBe(1);
  });
});
