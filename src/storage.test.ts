import { describe, it, expect } from 'vitest';
import {
  getBuildState,
  getStoredConfigPath,
  saveStoredConfigPath,
  setBuildState,
  EMPTY_STATE,
} from './storage';
import type { BuildState } from './types';

function memStore() {
  const m = new Map<string, unknown>();
  const global = new Map<string, unknown>();
  return {
    get: <T>(k: string) => m.get(k) as T | undefined,
    set: async <T>(k: string, v: T) => { m.set(k, v); },
    getGlobal: <T>(k: string) => global.get(k) as T | undefined,
    setGlobal: async <T>(k: string, v: T) => { global.set(k, v); },
    _map: m,
    _global: global,
  };
}

describe('storage', () => {
  it('returns EMPTY_STATE when nothing stored', () => {
    expect(getBuildState(memStore(), 'solution', 2026)).toEqual(EMPTY_STATE);
  });
  it('round-trips state under a (repo,year) key', async () => {
    const s = memStore();
    const state: BuildState = {
      status: 'success', warnings: 1, errors: 0, durationMs: 2000,
      finishedAt: '2026-06-15T00:00:00.000Z', builtCommit: 'abc',
      deployed: true, deployedAt: '2026-06-15T00:00:00.000Z',
    };
    await setBuildState(s, 'solution', 2026, state);
    expect(getBuildState(s, 'solution', 2026)).toEqual(state);
    expect(s._map.has('build:solution:2026')).toBe(true);
  });

  it('reads config path from global storage first', () => {
    const s = memStore();
    s._map.set('configPath', 'C:\\workspace\\.builds.json');
    s._global.set('configPath', 'C:\\global\\.builds.json');

    expect(getStoredConfigPath(s)).toBe('C:\\global\\.builds.json');
  });

  it('falls back to an existing workspace config path', () => {
    const s = memStore();
    s._map.set('configPath', 'C:\\workspace\\.builds.json');

    expect(getStoredConfigPath(s)).toBe('C:\\workspace\\.builds.json');
  });

  it('saves config path globally and mirrors it to workspace storage', async () => {
    const s = memStore();

    await saveStoredConfigPath(s, 'C:\\dev\\.builds.json');

    expect(s._global.get('configPath')).toBe('C:\\dev\\.builds.json');
    expect(s._map.get('configPath')).toBe('C:\\dev\\.builds.json');
  });
});
