import { describe, it, expect } from 'vitest';
import { parseLog } from './logParse';

describe('parseLog', () => {
  it('uses MSBuild summary counts when present', () => {
    const out = [
      'CSC : warning CS1591: Missing XML comment',
      'Program.cs(3,5): error CS0103: name not found',
      '',
      '    2 Warning(s)',
      '    1 Error(s)',
    ].join('\n');
    const r = parseLog(out, '');
    expect(r.warnings).toBe(2);
    expect(r.errors).toBe(1);
    expect(r.summary).toBe('2 warning(s), 1 error(s)');
  });

  it('falls back to counting unique diagnostic lines', () => {
    const out = [
      'a.cs(1,1): warning CS1591: x',
      'a.cs(1,1): warning CS1591: x',
      'b.cs(2,2): error CS0103: y',
    ].join('\n');
    const r = parseLog(out, '');
    expect(r.warnings).toBe(1);
    expect(r.errors).toBe(1);
    expect(r.errorLines).toHaveLength(1);
  });

  it('handles clean builds', () => {
    const r = parseLog('Build succeeded.\n    0 Warning(s)\n    0 Error(s)', '');
    expect(r.warnings).toBe(0);
    expect(r.errors).toBe(0);
  });
});
