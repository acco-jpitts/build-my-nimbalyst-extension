import { describe, it, expect } from 'vitest';
import { normalizeExecResult, makeHostExec } from './exec';

describe('normalizeExecResult', () => {
  it('passes through {stdout,stderr,exitCode}', () => {
    expect(normalizeExecResult({ stdout: 'a', stderr: 'b', exitCode: 2 }))
      .toEqual({ stdout: 'a', stderr: 'b', exitCode: 2 });
  });
  it('maps {output, code}', () => {
    expect(normalizeExecResult({ output: 'a', code: 1 }))
      .toEqual({ stdout: 'a', stderr: '', exitCode: 1 });
  });
  it('maps a bare string', () => {
    expect(normalizeExecResult('hello')).toEqual({ stdout: 'hello', stderr: '', exitCode: 0 });
  });
  it('maps {success:false} to exit 1', () => {
    expect(normalizeExecResult({ success: false }).exitCode).toBe(1);
  });
  it('handles null', () => {
    expect(normalizeExecResult(null)).toEqual({ stdout: '', stderr: '', exitCode: 0 });
  });
});

describe('makeHostExec', () => {
  it('calls host.exec and normalizes', async () => {
    const calls: any[] = [];
    const host = { exec: async (c: string, o?: any) => { calls.push([c, o]); return { stdout: 'ok', exitCode: 0 }; } };
    const exec = makeHostExec(host);
    const r = await exec('git status', { cwd: 'C:\\x' });
    expect(r).toEqual({ stdout: 'ok', stderr: '', exitCode: 0 });
    expect(calls[0]).toEqual(['git status', { cwd: 'C:\\x' }]);
  });
});
