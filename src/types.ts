export interface RepoConfig {
  id: string;
  label: string;
  workingDir: string;
  solution: string;
  executable: 'dotnet' | 'msbuild';
  git: boolean;
  baseArgs: string[];
  years: number[];
}

export interface BuildsConfigDefaults {
  isRepackable: boolean;
  generateDocumentationFile: boolean;
}

export interface BuildsConfig {
  repos: RepoConfig[];
  defaults: BuildsConfigDefaults;
}

export interface BuildOptions {
  isRepackable: boolean;
  generateDocumentationFile: boolean;
}

export interface EffectiveProperties {
  isRepackable: boolean;
  deployAddin: boolean;
  generateDocumentationFile: boolean;
}

export interface BuildCommand {
  executable: string;
  args: string[];          // one entry per argument, for the preview chips
  commandString: string;   // what we hand to host.exec
  cwd: string;
  configuration: string;   // e.g. "Debug.R26"
}

export interface NormalizedExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface ExecRunOptions {
  cwd?: string;
  timeout?: number;    // ms; host default is only 60000 — builds MUST override
  maxBuffer?: number;  // bytes; host default 10MB
}

export type ExecFn = (
  command: string,
  options?: ExecRunOptions,
) => Promise<NormalizedExecResult>;

export interface ParsedLog {
  warnings: number;
  errors: number;
  warningLines: string[];
  errorLines: string[];
  summary: string;
}

export interface BuildState {
  status: 'success' | 'failed' | 'not-built';
  warnings: number;
  errors: number;
  durationMs: number;
  finishedAt: string | null;
  builtCommit: string | null;
  deployed: boolean;
  deployedAt: string | null;
}

export interface GitPR {
  number: number;
  title: string;
  url: string;
}

export interface GitStatus {
  head: string | null;
  dirty: boolean;
  available: boolean;
  branch: string | null;
  ahead: number;
  behind: number;
  pr: GitPR | null;
}

export interface RowViewModel {
  year: number;
  release: string;                 // "R26"
  configuration: string;           // "Debug.R26"
  sourceChanged: boolean | null;   // null = git unavailable
  build: BuildState;
  outputCurrent: boolean | null;   // null = never built or git unavailable
  deployed: boolean;
  deployStale: boolean;
  lastDeployed: string | null;
}
