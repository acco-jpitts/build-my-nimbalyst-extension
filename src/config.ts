import type { BuildsConfig, RepoConfig } from './types';

function validateRepo(r: any, i: number): RepoConfig {
  const where = `repos[${i}]`;
  if (!r || typeof r !== 'object') throw new Error(`${where} must be an object`);
  if (!r.id) throw new Error(`${where}.id is required`);
  if (!r.workingDir) throw new Error(`${where}.workingDir is required`);
  if (!r.solution) throw new Error(`${where}.solution is required`);
  if (!Array.isArray(r.years) || r.years.length === 0) {
    throw new Error(`${where}.years must be a non-empty array`);
  }
  return {
    id: String(r.id),
    label: String(r.label ?? r.id),
    workingDir: String(r.workingDir),
    solution: String(r.solution),
    executable: r.executable === 'msbuild' ? 'msbuild' : 'dotnet',
    git: r.git !== false,
    baseArgs: Array.isArray(r.baseArgs) ? r.baseArgs.map(String) : [],
    years: r.years.map((y: any) => Number(y)).filter((y: number) => Number.isFinite(y)),
  };
}

export function parseConfig(raw: string): BuildsConfig {
  const text = raw.replace(/^﻿/, '');
  let json: any;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error(`Invalid JSON in config: ${(e as Error).message}`);
  }
  if (!json || !Array.isArray(json.repos) || json.repos.length === 0) {
    throw new Error('Config must contain a non-empty "repos" array');
  }
  const repos = json.repos.map((r: any, i: number) => validateRepo(r, i));
  const defaults = {
    isRepackable: json.defaults?.isRepackable ?? true,
    generateDocumentationFile: json.defaults?.generateDocumentationFile ?? false,
  };
  return { repos, defaults };
}
