import { describe, it, expect } from 'vitest';
import {
  deriveConfiguration, releaseLabel, effectiveProperties, effectivePropertiesForYear,
  isGenerateDocToggleEnabled, buildOptionsForYear, isRepackableToggleEnabled, buildCommand,
} from './rules';
import type { RepoConfig } from './types';

const repo: RepoConfig = {
  id: 'solution', label: 'Sln', workingDir: 'C:\\dev\\Sln',
  solution: 'Sln.sln', executable: 'dotnet', git: true,
  baseArgs: ['/v:minimal', '/nologo'], years: [2020, 2026, 2027],
};

describe('deriveConfiguration', () => {
  it('formats Debug.R{yy} from the year', () => {
    expect(deriveConfiguration(2026)).toBe('Debug.R26');
    expect(deriveConfiguration(2027)).toBe('Debug.R27');
    expect(deriveConfiguration(2020)).toBe('Debug.R20');
  });
});

describe('releaseLabel', () => {
  it('formats R{yy}', () => {
    expect(releaseLabel(2026)).toBe('R26');
  });
});

describe('effectiveProperties', () => {
  it('isRepackable=true forces deploy on and doc off', () => {
    expect(effectiveProperties({ isRepackable: true, generateDocumentationFile: true }))
      .toEqual({ isRepackable: true, deployAddin: true, generateDocumentationFile: false });
  });
  it('isRepackable=false forces deploy off and honors doc choice', () => {
    expect(effectiveProperties({ isRepackable: false, generateDocumentationFile: true }))
      .toEqual({ isRepackable: false, deployAddin: false, generateDocumentationFile: true });
  });
});

describe('buildOptionsForYear', () => {
  it('forces Revit 2027 builds to skip repacking', () => {
    expect(buildOptionsForYear(2027, { isRepackable: true, generateDocumentationFile: false }))
      .toEqual({ isRepackable: false, generateDocumentationFile: false });
  });

  it('preserves repackable choice for earlier years', () => {
    expect(buildOptionsForYear(2026, { isRepackable: true, generateDocumentationFile: false }))
      .toEqual({ isRepackable: true, generateDocumentationFile: false });
  });
});

describe('effectivePropertiesForYear', () => {
  it('deploys Revit 2027 without repacking', () => {
    expect(effectivePropertiesForYear(2027, { isRepackable: true, generateDocumentationFile: false }))
      .toEqual({ isRepackable: false, deployAddin: true, generateDocumentationFile: false });
  });

  it('keeps normal deploy behavior for earlier years', () => {
    expect(effectivePropertiesForYear(2026, { isRepackable: true, generateDocumentationFile: false }))
      .toEqual({ isRepackable: true, deployAddin: true, generateDocumentationFile: false });
    expect(effectivePropertiesForYear(2026, { isRepackable: false, generateDocumentationFile: true }))
      .toEqual({ isRepackable: false, deployAddin: false, generateDocumentationFile: true });
  });
});

describe('isRepackableToggleEnabled', () => {
  it('disables repacking for Revit 2027', () => {
    expect(isRepackableToggleEnabled(2027)).toBe(false);
    expect(isRepackableToggleEnabled(2026)).toBe(true);
  });
});

describe('isGenerateDocToggleEnabled', () => {
  it('only enabled when not repackable', () => {
    expect(isGenerateDocToggleEnabled({ isRepackable: true, generateDocumentationFile: false })).toBe(false);
    expect(isGenerateDocToggleEnabled({ isRepackable: false, generateDocumentationFile: false })).toBe(true);
  });
});

describe('buildCommand', () => {
  it('assembles args and a quoted command string', () => {
    const cmd = buildCommand(repo, 2026, { isRepackable: true, generateDocumentationFile: false });
    expect(cmd.configuration).toBe('Debug.R26');
    expect(cmd.cwd).toBe('C:\\dev\\Sln');
    expect(cmd.args).toEqual([
      'build', 'Sln.sln', '--configuration', 'Debug.R26',
      '/v:minimal', '/nologo',
      '/p:GenerateDocumentationFile=false',
      '/p:IsRepackable=true',
      '/p:DeployAddin=true',
    ]);
    expect(cmd.commandString).toBe(
      'dotnet build Sln.sln --configuration Debug.R26 /v:minimal /nologo ' +
      '/p:GenerateDocumentationFile=false /p:IsRepackable=true /p:DeployAddin=true');
  });
  it('quotes args containing spaces', () => {
    const spaced: RepoConfig = { ...repo, solution: 'My Sln.sln' };
    const cmd = buildCommand(spaced, 2026, { isRepackable: false, generateDocumentationFile: true });
    expect(cmd.commandString).toContain('"My Sln.sln"');
    expect(cmd.commandString).toContain('/p:DeployAddin=false');
    expect(cmd.commandString).toContain('/p:GenerateDocumentationFile=true');
  });
  it('never repacks Revit 2027 builds', () => {
    const cmd = buildCommand(repo, 2027, { isRepackable: true, generateDocumentationFile: false });

    expect(cmd.commandString).toContain('--configuration Debug.R27');
    expect(cmd.commandString).toContain('/p:IsRepackable=false');
    expect(cmd.commandString).toContain('/p:DeployAddin=true');
  });
});
