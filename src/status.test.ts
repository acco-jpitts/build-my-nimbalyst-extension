import { describe, it, expect } from 'vitest';
import { buildRow } from './status';
import { EMPTY_STATE } from './storage';
import type { BuildState, GitStatus } from './types';

const gitClean: GitStatus = { head: 'abc', dirty: false, available: true };
const gitNone: GitStatus = { head: null, dirty: false, available: false };

const built: BuildState = {
  status: 'success', warnings: 0, errors: 0, durationMs: 1000,
  finishedAt: '2026-06-15T00:00:00.000Z', builtCommit: 'abc',
  deployed: true, deployedAt: '2026-06-15T00:00:00.000Z',
};

describe('buildRow', () => {
  it('derives labels', () => {
    const row = buildRow(2026, EMPTY_STATE, gitNone);
    expect(row.release).toBe('R26');
    expect(row.configuration).toBe('Debug.R26');
  });
  it('not-built + no git => unknown current', () => {
    const row = buildRow(2026, EMPTY_STATE, gitNone);
    expect(row.sourceChanged).toBeNull();
    expect(row.outputCurrent).toBeNull();
    expect(row.deployed).toBe(false);
  });
  it('built at current commit => current, not stale', () => {
    const row = buildRow(2026, built, gitClean);
    expect(row.sourceChanged).toBe(false);
    expect(row.outputCurrent).toBe(true);
    expect(row.deployStale).toBe(false);
    expect(row.lastDeployed).toBe('2026-06-15T00:00:00.000Z');
  });
  it('built then source changed => stale deploy', () => {
    const row = buildRow(2026, built, { head: 'def', dirty: false, available: true });
    expect(row.sourceChanged).toBe(true);
    expect(row.outputCurrent).toBe(false);
    expect(row.deployStale).toBe(true);
  });
});
