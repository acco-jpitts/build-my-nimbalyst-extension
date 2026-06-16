import { describe, it, expect } from 'vitest';
import { parseConfig } from './config';

const good = JSON.stringify({
  repos: [{
    id: 'solution', label: 'Sln', workingDir: 'C:\\dev\\Sln',
    solution: 'Sln.sln', executable: 'dotnet', git: true,
    baseArgs: ['/nologo'], years: [2020, 2026],
  }],
  defaults: { isRepackable: true, generateDocumentationFile: false },
});

describe('parseConfig', () => {
  it('parses a valid config', () => {
    const c = parseConfig(good);
    expect(c.repos).toHaveLength(1);
    expect(c.repos[0].years).toEqual([2020, 2026]);
    expect(c.defaults.isRepackable).toBe(true);
  });

  it('strips a BOM', () => {
    expect(() => parseConfig('﻿' + good)).not.toThrow();
  });

  it('applies defaults for optional fields', () => {
    const c = parseConfig(JSON.stringify({
      repos: [{ id: 'r', workingDir: 'd', solution: 's.sln', years: [2026] }],
    }));
    expect(c.repos[0].executable).toBe('dotnet');
    expect(c.repos[0].git).toBe(true);
    expect(c.repos[0].baseArgs).toEqual([]);
    expect(c.defaults).toEqual({ isRepackable: true, generateDocumentationFile: false });
  });

  it('throws on invalid JSON', () => {
    expect(() => parseConfig('{ not json')).toThrow(/Invalid JSON/);
  });

  it('throws when repos is missing or empty', () => {
    expect(() => parseConfig('{"repos":[]}')).toThrow(/non-empty "repos"/);
  });

  it('throws when a repo is missing required fields', () => {
    expect(() => parseConfig('{"repos":[{"id":"x"}]}')).toThrow(/workingDir is required/);
  });
});
