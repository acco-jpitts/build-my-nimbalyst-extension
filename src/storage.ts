import type { BuildState } from './types';

export interface KeyValueStorage {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): Promise<void>;
}

export interface ConfigPathStorage extends KeyValueStorage {
  getGlobal?<T>(key: string): T | undefined;
  setGlobal?<T>(key: string, value: T): Promise<void>;
}

const CONFIG_PATH_KEY = 'configPath';
const key = (repoId: string, year: number) => `build:${repoId}:${year}`;
const yearKey = (repoId: string) => `selectedYear:${repoId}`;

export const EMPTY_STATE: BuildState = {
  status: 'not-built', warnings: 0, errors: 0, durationMs: 0,
  finishedAt: null, builtCommit: null, deployed: false, deployedAt: null,
};

export function getBuildState(storage: KeyValueStorage, repoId: string, year: number): BuildState {
  return storage.get<BuildState>(key(repoId, year)) ?? EMPTY_STATE;
}

export function setBuildState(
  storage: KeyValueStorage, repoId: string, year: number, state: BuildState,
): Promise<void> {
  return storage.set(key(repoId, year), state);
}

export function getStoredConfigPath(storage: ConfigPathStorage): string {
  const globalPath = storage.getGlobal?.<string>(CONFIG_PATH_KEY);
  if (typeof globalPath === 'string' && globalPath.length > 0) return globalPath;

  const workspacePath = storage.get<string>(CONFIG_PATH_KEY);
  return typeof workspacePath === 'string' ? workspacePath : '';
}

export async function saveStoredConfigPath(storage: ConfigPathStorage, path: string): Promise<void> {
  const value = path.trim();
  if (storage.setGlobal) await storage.setGlobal(CONFIG_PATH_KEY, value);
  await storage.set(CONFIG_PATH_KEY, value);
}

export function getStoredYear(storage: KeyValueStorage, repoId: string): number | null {
  const v = storage.get<number>(yearKey(repoId));
  return typeof v === 'number' ? v : null;
}

export function saveStoredYear(storage: KeyValueStorage, repoId: string, year: number): Promise<void> {
  return storage.set(yearKey(repoId), year);
}
