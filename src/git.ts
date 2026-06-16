import type { ExecFn, GitStatus, NormalizedExecResult } from './types';

const EMPTY: GitStatus = { head: null, dirty: false, available: false, branch: null, ahead: 0, behind: 0, pr: null };

async function safe(p: Promise<NormalizedExecResult>): Promise<NormalizedExecResult> {
  try { return await p; } catch { return { stdout: '', stderr: '', exitCode: 1 }; }
}

export async function getGitStatus(exec: ExecFn, cwd: string): Promise<GitStatus> {
  const dir = `"${cwd}"`;
  try {
    const headRes = await safe(exec(`git -C ${dir} rev-parse HEAD`));
    if (headRes.exitCode !== 0) return EMPTY;

    const [statusRes, branchRes, upstreamRes, prRes] = await Promise.all([
      safe(exec(`git -C ${dir} status --porcelain`)),
      safe(exec(`git -C ${dir} branch --show-current`)),
      safe(exec(`git -C ${dir} rev-list --left-right --count @{u}...HEAD`)),
      safe(exec(`gh pr view --json number,title,url`, { cwd })),
    ]);

    const branch = branchRes.stdout.trim() || null;

    let ahead = 0, behind = 0;
    if (upstreamRes.exitCode === 0) {
      const [b, a] = upstreamRes.stdout.trim().split(/\s+/).map(Number);
      behind = b || 0;
      ahead = a || 0;
    }

    let pr = null;
    if (prRes.exitCode === 0 && prRes.stdout.trim()) {
      try { pr = JSON.parse(prRes.stdout.trim()); } catch { /* noop */ }
    }

    return {
      head: headRes.stdout.trim() || null,
      dirty: statusRes.stdout.trim().length > 0,
      available: true,
      branch,
      ahead,
      behind,
      pr,
    };
  } catch {
    return EMPTY;
  }
}

export function isSourceChanged(git: GitStatus, builtCommit: string | null): boolean | null {
  if (!git.available) return null;
  if (git.dirty) return true;
  if (!builtCommit) return true;
  return git.head !== builtCommit;
}
