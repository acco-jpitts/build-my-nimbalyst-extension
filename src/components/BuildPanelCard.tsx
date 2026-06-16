import React from 'react';
import type { BuildsConfig, BuildOptions, BuildState } from '../types';
import {
  buildOptionsForYear,
  effectivePropertiesForYear,
  isGenerateDocToggleEnabled,
  isRepackableToggleEnabled,
} from '../rules';

function relTime(ts: string | null): string {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

function statusPill(state: BuildState) {
  if (state.status === 'success') return <span className="bs-pill bs-pill-success"><span className="bs-dot" />Success</span>;
  if (state.status === 'failed') return <span className="bs-pill bs-pill-error"><span className="bs-dot" />Failed</span>;
  return <span className="bs-pill bs-pill-muted">Not built</span>;
}

export function BuildPanelCard({
  config, repoId, year, opts, busy, packBusy, state, onRepo, onYear, onOpts, onBuild,
}: {
  config: BuildsConfig;
  repoId: string;
  year: number;
  opts: BuildOptions;
  busy: boolean;
  packBusy: boolean;
  state: BuildState;
  onRepo: (id: string) => void;
  onYear: (year: number) => void;
  onOpts: (o: BuildOptions) => void;
  onBuild: () => void;
}) {
  const repo = config.repos.find((r) => r.id === repoId);
  const yearOpts = buildOptionsForYear(year, opts);
  const repackableEnabled = isRepackableToggleEnabled(year);
  const docEnabled = isGenerateDocToggleEnabled(yearOpts);
  const eff = effectivePropertiesForYear(year, opts);
  const release = `R${String(year).slice(-2).padStart(2, '0')}`;

  const meta: string[] = [];
  if (state.status !== 'not-built') {
    if (state.warnings) meta.push(`${state.warnings} ${state.warnings === 1 ? 'warning' : 'warnings'}`);
    if (state.errors) meta.push(`${state.errors} ${state.errors === 1 ? 'error' : 'errors'}`);
    meta.push(`${Math.round(state.durationMs / 1000)}s`);
  }
  const finished = relTime(state.finishedAt);

  return (
    <div className="bs-card" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="bs-card-title">Build Panel</div>

      <div className="bs-fields-row">
        <label className="bs-field bs-field-grow">Repo
          <select value={repoId} onChange={(e) => onRepo(e.target.value)}>
            {config.repos.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </label>
        <label className="bs-field bs-field-year">Revit year
          <select value={year} onChange={(e) => onYear(Number(e.target.value))}>
            {repo?.years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>

      <div className="bs-config-line">
        <span>Configuration</span>
        <span className="bs-chip bs-chip-accent">Debug.{release}</span>
      </div>

      <div className="bs-toggles">
        <label className={`bs-toggle ${repackableEnabled ? '' : 'bs-disabled'}`}>
          <input type="checkbox" checked={yearOpts.isRepackable} disabled={!repackableEnabled}
            onChange={(e) => onOpts({ ...opts, isRepackable: e.target.checked })} />
          <span>IsRepackable</span>
          {!repackableEnabled && <span className="bs-toggle-note">Forced off for {release}</span>}
        </label>
        <label className={`bs-toggle ${docEnabled ? '' : 'bs-disabled'}`}>
          <input type="checkbox" disabled={!docEnabled} checked={eff.generateDocumentationFile}
            onChange={(e) => onOpts({ ...opts, generateDocumentationFile: e.target.checked })} />
          <span>XML documentation</span>
          <code>GenerateDocumentationFile</code>
          {!docEnabled && <span className="bs-toggle-note">Off while repackable</span>}
        </label>
      </div>

      <div className="bs-deploy-note">
        <span className="bs-deploy-dot" style={{ background: eff.deployAddin ? 'var(--bs-success)' : 'var(--nim-text-faint)' }} />
        {eff.deployAddin ? 'Deploys the add-in after a successful build.' : 'Build only — this target does not deploy.'}
      </div>

      <div className="bs-status-row">
        {statusPill(state)}
        {meta.length > 0 && <span className="bs-status-meta">{meta.join(' · ')}{finished ? ` · ${finished}` : ''}</span>}
      </div>

      <div style={{ marginTop: 'auto' }}>
        <button className="bs-btn bs-btn-primary bs-btn-block" disabled={busy || packBusy} onClick={onBuild}>
          {busy ? (<><span className="bs-spin" /> Building {release}…</>) : `Build ${release}`}
        </button>
      </div>
    </div>
  );
}
