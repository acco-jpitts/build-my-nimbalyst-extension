import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { makeHostExec } from '../exec';
import { parseConfig } from '../config';
import { buildCommand, effectivePropertiesForYear } from '../rules';
import { runBuild } from '../buildRunner';
import { getGitStatus } from '../git';
import {
  getBuildState,
  getStoredConfigPath,
  saveStoredConfigPath,
  getStoredYear,
  saveStoredYear,
  setBuildState,
  EMPTY_STATE,
  type ConfigPathStorage,
} from '../storage';
import { buildRow } from '../status';
import type {
  BuildsConfig, RepoConfig, BuildOptions, BuildState, GitStatus, RowViewModel, ExecFn, ParsedLog,
} from '../types';
import bundledConfig from '../builds.config';
import { BuildPanelCard } from './BuildPanelCard';
import { CommandPreviewCard } from './CommandPreviewCard';
import { LogTabs } from './LogTabs';
import { StatusTable } from './StatusTable';

interface PanelHostLike {
  exec(command: string, options?: { cwd?: string }): Promise<unknown>;
  storage: ConfigPathStorage;
}

export function BuildsPanel({ host }: { host: PanelHostLike }) {
  const exec: ExecFn = useMemo(() => makeHostExec(host), [host]);

  const [configPath, setConfigPath] = useState<string>(() => getStoredConfigPath(host.storage));
  const [pathInput, setPathInput] = useState<string>(configPath);
  const [showConfig, setShowConfig] = useState<boolean>(false);
  const [config, setConfig] = useState<BuildsConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  const [repoId, setRepoId] = useState<string>('');
  const [year, setYear] = useState<number>(0);
  const [opts, setOpts] = useState<BuildOptions>({ isRepackable: true, generateDocumentationFile: false });
  const [busyYear, setBusyYear] = useState<number | null>(null);
  const [git, setGit] = useState<GitStatus>({ head: null, dirty: false, available: false, branch: null, ahead: 0, behind: 0, pr: null });
  const [states, setStates] = useState<Record<number, BuildState>>({});
  const [parsed, setParsed] = useState<ParsedLog | null>(null);
  const [log, setLog] = useState<string>('');
  const [packLog, setPackLog] = useState<string>('');
  const [packBusy, setPackBusy] = useState<boolean>(false);

  const repo: RepoConfig | undefined = config?.repos.find((r) => r.id === repoId);

  const applyConfig = useCallback((parsedConfig: BuildsConfig) => {
    setConfig(parsedConfig);
    setConfigError(null);
    const first = parsedConfig.repos[0];
    setRepoId(first.id);
    const storedYear = getStoredYear(host.storage, first.id);
    setYear(storedYear && first.years.includes(storedYear) ? storedYear : first.years[first.years.length - 1]);
    setOpts({
      isRepackable: parsedConfig.defaults.isRepackable,
      generateDocumentationFile: parsedConfig.defaults.generateDocumentationFile,
    });
    setShowConfig(false);
  }, [host.storage]);

  const loadConfig = useCallback(async (path: string) => {
    // No override path — use the config bundled into the extension at build time.
    if (!path) { applyConfig(bundledConfig); return; }
    try {
      const res = await exec(`type "${path}"`);
      applyConfig(parseConfig(res.stdout));
    } catch (e) {
      // Fall back to bundled config on file read failure.
      applyConfig(bundledConfig);
      setConfigError((e as Error).message);
    }
  }, [exec, applyConfig]);

  useEffect(() => { loadConfig(configPath); }, [loadConfig, configPath]);

  const refreshRepo = useCallback(async (r: RepoConfig) => {
    const next: Record<number, BuildState> = {};
    for (const y of r.years) next[y] = getBuildState(host.storage, r.id, y);
    setStates(next);
    setGit(r.git ? await getGitStatus(exec, r.workingDir) : { head: null, dirty: false, available: false, branch: null, ahead: 0, behind: 0, pr: null });
  }, [exec, host.storage]);

  useEffect(() => { if (repo) refreshRepo(repo); }, [repo, refreshRepo]);

  const onBuild = useCallback(async (targetYear: number) => {
    if (!repo || busyYear !== null) return;
    setYear(targetYear);
    void saveStoredYear(host.storage, repoId, targetYear);
    setBusyYear(targetYear);
    try {
      const cmd = buildCommand(repo, targetYear, opts);
      const result = await runBuild(exec, cmd);
      const gitNow = repo.git ? await getGitStatus(exec, repo.workingDir) : git;
      const deployAddin = effectivePropertiesForYear(targetYear, opts).deployAddin;
      const finishedAt = new Date().toISOString();
      const state: BuildState = {
        status: result.success ? 'success' : 'failed',
        warnings: result.parsed.warnings,
        errors: result.parsed.errors,
        durationMs: result.durationMs,
        finishedAt,
        builtCommit: gitNow.head,
        deployed: result.success && deployAddin,
        deployedAt: result.success && deployAddin ? finishedAt : null,
      };
      await setBuildState(host.storage, repo.id, targetYear, state);
      setStates((prev) => ({ ...prev, [targetYear]: state }));
      setGit(gitNow);
      setParsed(result.parsed);
      setLog(result.log);
    } finally {
      setBusyYear(null);
    }
  }, [repo, opts, exec, busyYear, git, host.storage]);

  const openInVS = useCallback(async () => {
    if (!repo) return;
    const slnPath = `${repo.workingDir}\\${repo.solution}`;
    const slnName = repo.solution.replace(/\.sln$/i, '');
    // Use vswhere to find the latest VS installation (avoids PATH resolving to VS 2022).
    // All strings inside the PS script use single quotes so no double-quote escaping is needed.
    const ps = [
      `$vsw = [IO.Path]::Combine([Environment]::GetFolderPath('ProgramFilesX86'), 'Microsoft Visual Studio\\Installer\\vswhere.exe')`,
      `$vs = if (Test-Path $vsw) { (& $vsw -latest -property installationPath) } else { $null }`,
      `$de = if ($vs) { [IO.Path]::Combine($vs, 'Common7\\IDE\\devenv.exe') } else { 'devenv' }`,
      `$p = Get-Process devenv -EA 0 | Where-Object MainWindowTitle -Match '${slnName}' | Select-Object -First 1`,
      `if ($p) { Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.Interaction]::AppActivate($p.Id) } else { Start-Process $de '${slnPath}' }`,
    ].join('; ');
    await exec(`powershell -NoProfile -WindowStyle Hidden -Command "${ps}"`);
  }, [repo, exec]);

  const rows: RowViewModel[] = repo ? repo.years.map((y) => buildRow(y, states[y] ?? EMPTY_STATE, git)).reverse() : [];
  const currentCmd = repo && year ? buildCommand(repo, year, opts) : null;
  const currentState = (year && states[year]) ? states[year] : EMPTY_STATE;

  return (
    <div className="bs-root" data-testid="builds-panel">
      <div className="bs-shell">
        <header className="bs-header">
          <div>
            <h1>Builds</h1>
            {repo && (
              <div className="bs-subtitle">
                <span>{repo.label}</span>
                <span className="bs-bullet" /><span>{repo.years.length} targets</span>
                {git.available && git.branch && (<><span className="bs-bullet" /><code>{git.branch}</code></>)}
                {git.available && git.head && (<><span className="bs-bullet" /><code>{git.head.slice(0, 7)}</code></>)}
                {git.available && (git.ahead > 0 || git.behind > 0) && (
                  <><span className="bs-bullet" /><span style={{ letterSpacing: '.01em' }}>
                    {git.ahead > 0 && <span style={{ color: 'var(--bs-success)' }}>↑{git.ahead}</span>}
                    {git.ahead > 0 && git.behind > 0 && ' '}
                    {git.behind > 0 && <span style={{ color: 'var(--bs-warn)' }}>↓{git.behind}</span>}
                  </span></>
                )}
                {git.pr && (
                  <><span className="bs-bullet" /><span style={{ color: 'var(--bs-primary)' }}>PR #{git.pr.number}</span></>
                )}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {repo && (
              <button className="bs-btn" onClick={openInVS}>Open in VS</button>
            )}
            <button className="bs-btn" onClick={() => setShowConfig((s) => !s)}>⚙ Config</button>
          </div>
        </header>

        {showConfig && (
          <div className="bs-card">
            <div className="bs-card-title">Config file path</div>
            <div className="bs-config-row">
              <input className="bs-input" value={pathInput} placeholder="C:\\path\\to\\.builds.json"
                onChange={(e) => setPathInput(e.target.value)} />
              <button className="bs-btn bs-btn-primary" onClick={async () => {
                await saveStoredConfigPath(host.storage, pathInput);
                setPathInput(pathInput.trim());
                setConfigPath(pathInput.trim());
              }}>Save &amp; Load</button>
            </div>
            {configError && <div className="bs-error">{configError}</div>}
          </div>
        )}

        {!config && !showConfig && (
          <div className="bs-card"><div className="bs-error">{configError ?? 'No config loaded.'}</div></div>
        )}

        {config && repo && (
          <>
            <div className="bs-grid">
              <BuildPanelCard
                config={config} repoId={repoId} year={year} opts={opts}
                busy={busyYear !== null} packBusy={packBusy} state={currentState}
                onRepo={(id) => setRepoId(id)}
                onYear={(y) => { setYear(y); void saveStoredYear(host.storage, repoId, y); }}
                onOpts={setOpts}
                onBuild={() => onBuild(year)}
              />
              <CommandPreviewCard cmd={currentCmd} repo={repo} exec={exec} onPackLog={setPackLog} onPackBusy={setPackBusy} buildBusy={busyYear !== null} />
            </div>
            <LogTabs parsed={parsed} log={log} packLog={packLog} />
            <StatusTable rows={rows} busyYear={busyYear} packBusy={packBusy} onBuild={onBuild} />
          </>
        )}
      </div>
    </div>
  );
}
