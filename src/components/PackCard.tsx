import React, { useEffect, useRef, useState } from 'react';
import type { ExecFn, RepoConfig } from '../types';

const PACK_TIMEOUT_MS = 40 * 60 * 1000; // 40 min

function fmtElapsed(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}

type PackStatus = 'idle' | 'running' | 'success' | 'failed';

export function PackCard({ repo, exec }: { repo: RepoConfig; exec: ExecFn }) {
  const [status, setStatus] = useState<PackStatus>('idle');
  const [msiName, setMsiName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => {
      if (startRef.current !== null) setElapsed(Date.now() - startRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [status]);

  const onPack = async () => {
    if (status === 'running') return;
    setStatus('running');
    setMsiName(null);
    setError(null);
    setElapsed(0);
    startRef.current = Date.now();

    try {
      const packDir = `${repo.workingDir}\\build`;
      const outputDir = `${repo.workingDir}\\output`;

      const result = await exec('dotnet run -- pack', {
        cwd: packDir,
        timeout: PACK_TIMEOUT_MS,
      });

      if (result.exitCode !== 0) {
        setError((result.stderr || result.stdout || 'Pack exited with a non-zero code.').trim());
        setStatus('failed');
        return;
      }

      // List MSIs newest-first (/o-d = sort by date descending)
      const listRes = await exec(`dir /b /o-d "${outputDir}\\*.msi"`);
      const msis = listRes.stdout.trim().split(/\r?\n/).filter(Boolean);
      setMsiName(msis[0] ?? null);
      setStatus('success');
    } catch (e) {
      setError((e as Error).message);
      setStatus('failed');
    }
  };

  return (
    <div className="bs-card">
      <div className="bs-card-head">
        <div className="bs-card-title">Pack</div>
        {status === 'success' && <span className="bs-pill bs-pill-success"><span className="bs-dot" />Done</span>}
        {status === 'failed' && <span className="bs-pill bs-pill-error"><span className="bs-dot" />Failed</span>}
      </div>

      <div style={{ fontSize: '12px', color: 'var(--nim-text-muted)', marginBottom: '16px' }}>
        Runs <span className="bs-chip">dotnet run -- pack</span> from <span className="bs-chip">{repo.workingDir}\build</span> to produce an MSI installer.
        Typically takes 30–35 minutes.
      </div>

      {msiName && (
        <div className="bs-term" style={{ marginBottom: '14px' }}>
          <span className="bs-term-prompt">MSI  </span>
          <span style={{ color: 'var(--nim-text)', fontWeight: 500 }}>{msiName}</span>
        </div>
      )}

      {!msiName && status === 'success' && (
        <div className="bs-muted" style={{ marginBottom: '14px' }}>Pack succeeded but no .msi found in output/.</div>
      )}

      {error && (
        <div className="bs-error" style={{ marginBottom: '12px', fontSize: '12px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {error}
        </div>
      )}

      <button
        className="bs-btn bs-btn-primary bs-btn-block"
        disabled={status === 'running'}
        onClick={onPack}
      >
        {status === 'running'
          ? <><span className="bs-spin" /> Packing… {fmtElapsed(elapsed)}</>
          : status === 'success' ? 'Pack Again' : 'Pack (MSI)'}
      </button>
    </div>
  );
}
