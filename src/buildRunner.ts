import type { ExecFn, BuildCommand, ParsedLog } from './types';
import { parseLog } from './logParse';

// The host's exec timeout defaults to 60s; real builds run minutes. Override.
export const BUILD_TIMEOUT_MS = 600_000;       // 10 minutes
export const BUILD_MAX_BUFFER = 64 * 1024 * 1024; // 64 MB of build log

export interface BuildRunResult {
  exitCode: number;
  durationMs: number;
  log: string;
  parsed: ParsedLog;
  success: boolean;
}

export async function runBuild(exec: ExecFn, cmd: BuildCommand): Promise<BuildRunResult> {
  const start = Date.now();
  const res = await exec(cmd.commandString, {
    cwd: cmd.cwd,
    timeout: BUILD_TIMEOUT_MS,
    maxBuffer: BUILD_MAX_BUFFER,
  });
  const durationMs = Date.now() - start;
  const parsed = parseLog(res.stdout, res.stderr);
  const log = `${res.stdout}\n${res.stderr}`.trim();
  const success = res.exitCode === 0 && parsed.errors === 0;
  return { exitCode: res.exitCode, durationMs, log, parsed, success };
}
