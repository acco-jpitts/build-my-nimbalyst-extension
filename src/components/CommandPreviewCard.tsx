import React, { useEffect, useRef, useState } from 'react';
import type { BuildCommand, ExecFn, RepoConfig } from '../types';

const PACK_TIMEOUT_MS = 40 * 60 * 1000;

function fmtElapsed(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}

type PackStatus = 'idle' | 'confirming' | 'running' | 'success' | 'failed';

export function CommandPreviewCard({
  cmd, repo, exec, onPackLog, onPackBusy, buildBusy,
}: {
  cmd: BuildCommand | null;
  repo: RepoConfig | undefined;
  exec: ExecFn;
  onPackLog: (log: string) => void;
  onPackBusy: (busy: boolean) => void;
  buildBusy: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [packStatus, setPackStatus] = useState<PackStatus>('idle');
  const [msiName, setMsiName] = useState<string | null>(null);
  const [packError, setPackError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (packStatus !== 'running') return;
    const id = setInterval(() => {
      if (startRef.current !== null) setElapsed(Date.now() - startRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [packStatus]);

  const copy = () => {
    if (!cmd) return;
    try { navigator.clipboard?.writeText(cmd.commandString); } catch { /* noop */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const startPack = async () => {
    if (!repo) return;
    setPackStatus('running');
    onPackBusy(true);
    setMsiName(null);
    setPackError(null);
    setElapsed(0);
    startRef.current = Date.now();
    try {
      const packDir = `${repo.workingDir}\\build`;
      const outputDir = `${repo.workingDir}\\output`;
      const result = await exec('dotnet run -- pack', { cwd: packDir, timeout: PACK_TIMEOUT_MS });
      const log = `${result.stdout}\n${result.stderr}`.trim();
      onPackLog(log);
      if (result.exitCode !== 0) {
        setPackError((result.stderr || result.stdout || 'Pack exited with a non-zero code.').trim());
        setPackStatus('failed');
        onPackBusy(false);
        return;
      }
      const listRes = await exec(`dir /b /o-d "${outputDir}\\*.msi"`);
      const msis = listRes.stdout.trim().split(/\r?\n/).filter(Boolean);
      setMsiName(msis[0] ?? null);
      setPackStatus('success');
      onPackBusy(false);
    } catch (e) {
      setPackError((e as Error).message);
      setPackStatus('failed');
      onPackBusy(false);
    }
  };

  const args = cmd ? cmd.commandString.slice(cmd.executable.length).trimStart() : '';

  return (
    <div className="bs-card" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="bs-card-head">
        <div className="bs-card-title">Command Preview</div>
        {cmd && (
          <button className="bs-btn bs-btn-sm" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        )}
      </div>

      {!cmd ? (
        <div className="bs-muted">Select a repo and year.</div>
      ) : (
        <>
          <div className="bs-term"><span className="bs-term-prompt">$ </span><span className="bs-term-exe">{cmd.executable}</span> <span className="bs-term-args">{args}</span></div>
          <div className="bs-kv">
            <div className="bs-k">Working dir</div>
            <div className="bs-v"><code>{cmd.cwd}</code></div>
            <div className="bs-k">Configuration</div>
            <div className="bs-v"><span className="bs-chip bs-chip-accent">{cmd.configuration}</span></div>
            <div className="bs-k">Executable</div>
            <div className="bs-v"><span className="bs-chip">{cmd.executable}</span></div>
          </div>
        </>
      )}

      {/* Pack section */}
      <div style={{ borderTop: '1px solid var(--bs-hair)', marginTop: 'auto', paddingTop: '16px' }}>
        <div className="bs-card-title" style={{ marginBottom: '12px' }}>Pack</div>

        {/* Confirmation prompt */}
        {packStatus === 'confirming' && (
          <div style={{
            background: 'color-mix(in srgb, var(--nim-bg, #000) 55%, transparent)',
            border: '1px solid var(--bs-hair)',
            borderRadius: '8px',
            padding: '14px 16px',
            marginBottom: '12px',
          }}>
            <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
              Build local installer?
            </div>
            <div style={{ fontSize: '12px', color: 'var(--nim-text-muted)', marginBottom: '14px' }}>
              Runs <span className="bs-chip">dotnet run -- pack</span> and takes 30–35 minutes.
              Output will appear in the console below when complete.
            </div>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button className="bs-btn bs-btn-sm" onClick={() => setPackStatus('idle')}>Cancel</button>
              <button className="bs-btn bs-btn-sm bs-btn-primary" onClick={startPack}>Yes, Pack</button>
            </div>
          </div>
        )}

        {msiName && (
          <div className="bs-term" style={{ marginBottom: '12px' }}>
            <span className="bs-term-prompt">MSI  </span>
            <span style={{ color: 'var(--nim-text)', fontWeight: 500 }}>{msiName}</span>
          </div>
        )}
        {!msiName && packStatus === 'success' && (
          <div className="bs-muted" style={{ marginBottom: '12px' }}>Pack succeeded but no .msi found in output/.</div>
        )}
        {packError && (
          <div className="bs-error" style={{ marginBottom: '12px', fontSize: '12px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {packError}
          </div>
        )}

        {packStatus !== 'confirming' && (
          <button
            className="bs-btn bs-btn-primary bs-btn-block"
            disabled={packStatus === 'running' || buildBusy || !repo}
            onClick={() => packStatus !== 'running' && !buildBusy && setPackStatus('confirming')}
          >
            {packStatus === 'running'
              ? <><span className="bs-spin" /> Packing… {fmtElapsed(elapsed)}</>
              : packStatus === 'success' ? 'Pack Again' : 'Pack (MSI)'}
          </button>
        )}
      </div>
    </div>
  );
}
