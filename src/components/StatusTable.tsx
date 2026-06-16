import React from 'react';
import type { BuildState, RowViewModel } from '../types';

function relTime(ts: string | null): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

type Tone = 'success' | 'warn' | 'error' | 'muted';

function Pill({ tone, dot, children }: { tone: Tone; dot?: boolean; children: React.ReactNode }) {
  return (
    <span className={`bs-pill bs-pill-${tone}`}>
      {dot && tone !== 'muted' && <span className="bs-dot" />}
      {children}
    </span>
  );
}

function statusPill(build: BuildState) {
  if (build.status === 'success') return <Pill tone="success" dot>Success</Pill>;
  if (build.status === 'failed') return <Pill tone="error" dot>Failed</Pill>;
  return <Pill tone="muted">Not built</Pill>;
}

function buildMeta(build: BuildState): string {
  if (build.status === 'not-built') return '';
  const parts: string[] = [];
  if (build.warnings) parts.push(`${build.warnings} ${build.warnings === 1 ? 'warning' : 'warnings'}`);
  if (build.errors) parts.push(`${build.errors} ${build.errors === 1 ? 'error' : 'errors'}`);
  parts.push(`${Math.round(build.durationMs / 1000)}s`);
  return parts.join(' · ');
}

function sourcePill(row: RowViewModel) {
  if (row.sourceChanged === null) return <Pill tone="muted">—</Pill>;
  return row.sourceChanged ? <Pill tone="warn">Changed</Pill> : <Pill tone="success">Clean</Pill>;
}

function outputPill(row: RowViewModel) {
  if (row.build.status === 'not-built' || row.outputCurrent === null) return <Pill tone="muted">—</Pill>;
  return row.outputCurrent ? <Pill tone="success">Current</Pill> : <Pill tone="warn">Stale</Pill>;
}

function deployPill(row: RowViewModel) {
  if (!row.deployed) return <Pill tone="muted">—</Pill>;
  return row.deployStale ? <Pill tone="warn">Stale</Pill> : <Pill tone="success">Deployed</Pill>;
}

export function StatusTable({
  rows, busyYear, packBusy, onBuild,
}: {
  rows: RowViewModel[];
  busyYear: number | null;
  packBusy: boolean;
  onBuild: (year: number) => void;
}) {
  return (
    <div className="bs-card">
      <div className="bs-card-title">Build / Deploy Status</div>
      <div className="bs-table-scroll">
        <table className="bs-table">
          <thead>
            <tr>
              <th>Target</th><th>Build</th><th>Source</th><th>Output</th><th>Deploy</th><th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const meta = buildMeta(r.build);
              return (
                <tr key={r.year} className={r.build.status === 'failed' ? 'bs-row-fail' : ''}>
                  <td>
                    <div className="bs-cell-stack">
                      <span className="bs-cell-target">{r.release} · {r.year}</span>
                      <span className="bs-sub bs-sub-mono">{r.configuration}</span>
                    </div>
                  </td>
                  <td>
                    <div className="bs-cell-stack">
                      {statusPill(r.build)}
                      {meta && <span className="bs-sub">{meta} · {relTime(r.build.finishedAt)}</span>}
                    </div>
                  </td>
                  <td>{sourcePill(r)}</td>
                  <td>{outputPill(r)}</td>
                  <td>
                    <div className="bs-cell-stack">
                      {deployPill(r)}
                      {r.deployed && r.lastDeployed && <span className="bs-sub">{relTime(r.lastDeployed)}</span>}
                    </div>
                  </td>
                  <td>
                    <button className="bs-btn" disabled={busyYear !== null || packBusy} onClick={() => onBuild(r.year)}>
                      {busyYear === r.year ? (<><span className="bs-spin" /> Building</>) : 'Build'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
