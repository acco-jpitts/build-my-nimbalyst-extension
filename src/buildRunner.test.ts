import { describe, it, expect } from 'vitest';
import { runBuild } from './buildRunner';
import type { ExecFn, BuildCommand } from './types';

const cmd: BuildCommand = {
  executable: 'dotnet',
  args: ['build', 'Sln.sln'],
  commandString: 'dotnet build Sln.sln',
  cwd: 'C:\\dev\\Sln',
  configuration: 'Debug.R26',
};

describe('runBuild', () => {
  it('marks success on exit 0 with no errors', async () => {
    const exec: ExecFn = async (c, o) => {
      expect(c).toBe('dotnet build Sln.sln');
      expect(o?.cwd).toBe('C:\\dev\\Sln');
      expect(o?.timeout).toBeGreaterThanOrEqual(600_000);
      return { stdout: 'Build succeeded.\n    1 Warning(s)\n    0 Error(s)', stderr: '', exitCode: 0 };
    };
    const r = await runBuild(exec, cmd);
    expect(r.success).toBe(true);
    expect(r.parsed.warnings).toBe(1);
    expect(r.parsed.errors).toBe(0);
    expect(r.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('marks failure on nonzero exit', async () => {
    const exec: ExecFn = async () => ({ stdout: 'x.cs: error CS0103: y\n    0 Warning(s)\n    1 Error(s)', stderr: '', exitCode: 1 });
    const r = await runBuild(exec, cmd);
    expect(r.success).toBe(false);
    expect(r.parsed.errors).toBe(1);
  });

  it('marks failure when errors parsed even if exit 0', async () => {
    const exec: ExecFn = async () => ({ stdout: 'a.cs: error CS1: z', stderr: '', exitCode: 0 });
    const r = await runBuild(exec, cmd);
    expect(r.success).toBe(false);
  });
});
