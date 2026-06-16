import type { ExecFn, NormalizedExecResult, ExecRunOptions } from './types';

export interface ExecCapableHost {
  exec(command: string, options?: ExecRunOptions): Promise<unknown>;
}

export function normalizeExecResult(raw: any): NormalizedExecResult {
  if (raw == null) return { stdout: '', stderr: '', exitCode: 0 };
  if (typeof raw === 'string') return { stdout: raw, stderr: '', exitCode: 0 };
  const stdout = raw.stdout ?? raw.output ?? raw.out ?? '';
  const stderr = raw.stderr ?? raw.err ?? '';
  const exitCode = raw.exitCode ?? raw.code ?? (raw.success === false ? 1 : 0);
  return { stdout: String(stdout), stderr: String(stderr), exitCode: Number(exitCode) || 0 };
}

export function makeHostExec(host: ExecCapableHost): ExecFn {
  return async (command, options) => normalizeExecResult(await host.exec(command, options));
}
