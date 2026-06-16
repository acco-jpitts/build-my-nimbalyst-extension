import type { ParsedLog } from './types';

function dedupe(lines: string[]): string[] {
  return [...new Set(lines.map((l) => l.trim()))];
}

export function parseLog(stdout: string, stderr: string): ParsedLog {
  const text = `${stdout}\n${stderr}`;
  const lines = text.split(/\r?\n/);

  const warningLines = dedupe(lines.filter((l) => /\bwarning\s+[A-Za-z]{1,3}\d+/.test(l)));
  const errorLines = dedupe(lines.filter((l) => /\berror\s+[A-Za-z]{1,3}\d+/.test(l)));

  const warnSummary = text.match(/(\d+)\s+Warning\(s\)/i);
  const errSummary = text.match(/(\d+)\s+Error\(s\)/i);

  const warnings = warnSummary ? parseInt(warnSummary[1], 10) : warningLines.length;
  const errors = errSummary ? parseInt(errSummary[1], 10) : errorLines.length;

  return {
    warnings,
    errors,
    warningLines,
    errorLines,
    summary: `${warnings} warning(s), ${errors} error(s)`,
  };
}
