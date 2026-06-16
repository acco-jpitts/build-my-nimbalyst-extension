import { describe, it, expect } from 'vitest';
import { getGitStatus, isSourceChanged } from './git';
import type { ExecFn, NormalizedExecResult } from './types';

function fakeExec(map: Record<string, NormalizedExecResult>): ExecFn {
  return async (cmd) => map[cmd] ?? { stdout: '', stderr: '', exitCode: 0 };
}

describe('getGitStatus', () => {
  it('reads HEAD and dirty flag with git -C', async () => {
    const exec = fakeExec({
      'git -C "C:\\dev\\Sln" rev-parse HEAD': { stdout: 'abc123\n', stderr: '', exitCode: 0 },
      'git -C "C:\\dev\\Sln" status --porcelain': { stdout: ' M file.cs\n', stderr: '', exitCode: 0 },
    });
    expect(await getGitStatus(exec, 'C:\\dev\\Sln')).toEqual({ head: 'abc123', dirty: true, available: true });
  });

  it('reports unavailable when rev-parse fails', async () => {
    const exec = fakeExec({
      'git -C "C:\\dev\\Sln" rev-parse HEAD': { stdout: '', stderr: 'not a repo', exitCode: 128 },
    });
    expect(await getGitStatus(exec, 'C:\\dev\\Sln')).toEqual({ head: null, dirty: false, available: false });
  });
});

describe('isSourceChanged', () => {
  it('null when git unavailable', () => {
    expect(isSourceChanged({ head: null, dirty: false, available: false }, 'abc')).toBeNull();
  });
  it('true when dirty', () => {
    expect(isSourceChanged({ head: 'abc', dirty: true, available: true }, 'abc')).toBe(true);
  });
  it('true when never built', () => {
    expect(isSourceChanged({ head: 'abc', dirty: false, available: true }, null)).toBe(true);
  });
  it('compares HEAD to built commit', () => {
    expect(isSourceChanged({ head: 'abc', dirty: false, available: true }, 'abc')).toBe(false);
    expect(isSourceChanged({ head: 'def', dirty: false, available: true }, 'abc')).toBe(true);
  });
});
