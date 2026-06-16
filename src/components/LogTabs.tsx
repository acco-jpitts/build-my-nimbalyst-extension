import React, { useEffect, useState } from 'react';
import type { ParsedLog } from '../types';

type Tab = 'we' | 'full' | 'diag' | 'summary' | 'pack';

export function LogTabs({
  parsed, log, packLog,
}: {
  parsed: ParsedLog | null;
  log: string;
  packLog: string;
}) {
  const [tab, setTab] = useState<Tab>('we');
  const issues = parsed ? parsed.warnings + parsed.errors : 0;

  // Auto-switch to pack tab when pack output arrives
  useEffect(() => {
    if (packLog) setTab('pack');
  }, [packLog]);

  const tabs: [Tab, string][] = [
    ['we', 'Warnings / Errors'],
    ['full', 'Full Log'],
    ['diag', 'Diagnostics'],
    ['summary', 'Summary'],
    ...(packLog ? [['pack', 'Pack Log'] as [Tab, string]] : []),
  ];

  return (
    <div className="bs-card">
      <div className="bs-card-title">Output</div>
      <div className="bs-tabs">
        {tabs.map(([id, label]) => (
          <button key={id} className={`bs-tab ${tab === id ? 'bs-tab-active' : ''}`} onClick={() => setTab(id)}>
            {label}{id === 'we' && issues > 0 && <span className="bs-count">{issues}</span>}
          </button>
        ))}
      </div>
      <div className="bs-log">
        {tab !== 'pack' && !parsed && !log && <div className="bs-muted">No build run yet.</div>}

        {tab === 'we' && parsed && (
          <>
            {parsed.errorLines.map((l, i) => (
              <div key={`e${i}`} className="bs-log-line bs-log-error"><span className="bs-log-tag">error</span><span className="bs-log-msg">{l}</span></div>
            ))}
            {parsed.warningLines.map((l, i) => (
              <div key={`w${i}`} className="bs-log-line bs-log-warn"><span className="bs-log-tag">warning</span><span className="bs-log-msg">{l}</span></div>
            ))}
            {parsed.errorLines.length === 0 && parsed.warningLines.length === 0 &&
              <div className="bs-muted">No warnings or errors.</div>}
          </>
        )}
        {tab === 'full' && <pre className="bs-pre">{log || '(empty)'}</pre>}
        {tab === 'diag' && parsed && (
          <pre className="bs-pre">{JSON.stringify({ warnings: parsed.warnings, errors: parsed.errors }, null, 2)}</pre>
        )}
        {tab === 'summary' && parsed && <div className="bs-summary">{parsed.summary}</div>}
        {tab === 'pack' && <pre className="bs-pre">{packLog || '(empty)'}</pre>}
      </div>
    </div>
  );
}
