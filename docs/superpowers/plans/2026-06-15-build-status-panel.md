# Build Status Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Nimbalyst panel that lets the user pick a repo + Revit year + build options and run real `dotnet`/`msbuild` builds, then shows per-year build & deploy status.

**Architecture:** A fullscreen Panel (`PanelHost.exec` runs builds as console commands). All business logic lives in small **pure** modules (`rules`, `logParse`, `config`, `git`, `buildRunner`, `storage`, `status`) that take an injected `exec`/`storage` so they unit-test without invoking real tools. The React container (`BuildsPanel`) wires those modules to presentational components.

**Tech Stack:** TypeScript, React 18, Vite (`@nimbalyst/extension-sdk/vite`), Vitest (unit tests), Playwright via `extension_test_run` (smoke). Built/installed exclusively through the `mcp__nimbalyst-extension-dev__*` MCP tools.

> **No git in this workspace.** This folder is not a git repository and the user declined `git init`. Wherever a normal plan would `git commit`, this plan uses a **Checkpoint** (run tests / reload / verify) instead. If you later run `git init`, commit at each checkpoint.

> **Build/install rule (from CLAUDE.md):** never run `npm run build` by hand. Use `mcp__nimbalyst-extension-dev__extension_reload` with `extensionId: "com.developer.build-my-nimbalyst-extension"` and `path` = project root. Unit tests (`npx vitest`) DO run directly.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `src/types.ts` | All shared interfaces (config, options, state, view models, exec) |
| `src/rules.ts` | Pure: year→`Debug.R{yy}`, toggles→effective props, command/args |
| `src/logParse.ts` | Pure: build stdout/stderr → warnings/errors/summary |
| `src/config.ts` | Pure: parse + validate `.builds.json` text |
| `src/exec.ts` | Adapter: normalize `host.exec(...)` into `{stdout,stderr,exitCode}` |
| `src/git.ts` | Git HEAD/dirty via injected exec + `isSourceChanged` |
| `src/buildRunner.ts` | Run a build command via exec, assemble result |
| `src/storage.ts` | Per-`(repo,year)` `BuildState` over a key/value store |
| `src/status.ts` | Pure: `BuildState` + `GitStatus` → table `RowViewModel` |
| `src/components/BuildsPanel.tsx` | Container: load config, hold state, wire everything |
| `src/components/BuildPanelCard.tsx` | Repo/year selectors, toggles, status line, Build button |
| `src/components/CommandPreviewCard.tsx` | Executable + one chip per arg + working dir |
| `src/components/LogTabs.tsx` | Warnings/Errors · Full Log · Diagnostics · Summary |
| `src/components/StatusTable.tsx` | One row per year with status columns |
| `src/styles.css` | Theming via Nimbalyst CSS variables |
| `src/index.tsx` | Exports `panels`, `activate`, `deactivate`; imports CSS |
| `manifest.json` | `permissions.filesystem`, `contributions.panels` |
| `vitest.config.ts` | Vitest config (node env, `src/**/*.test.ts`) |
| `.builds.sample.json` | Documented sample config (placeholder paths) |

---

## Task 1: Project setup, manifest, empty panel

**Files:**
- Modify: `package.json`
- Modify: `tsconfig.json`
- Modify: `vite.config.ts`
- Modify: `manifest.json`
- Create: `src/index.tsx` (and delete `src/index.ts`)
- Create: `src/components/BuildsPanel.tsx` (stub)
- Create: `vitest.config.ts`

- [ ] **Step 1: Add dependencies and test script**

Set `package.json` to:

```json
{
  "name": "com-developer-build-my-nimbalyst-extension",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "vite build",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^18.2.0"
  },
  "devDependencies": {
    "@nimbalyst/extension-sdk": "^0.1.0",
    "@types/react": "^18.2.0",
    "typescript": "^5.0.0",
    "vite": "^7.1.12",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Install**

Run: `npm install`
Expected: completes; `node_modules/@nimbalyst/extension-sdk` and `node_modules/vitest` exist.

- [x] **Step 3: Runtime contracts — VERIFIED (recorded by controller from `node_modules/@nimbalyst/extension-sdk@0.1.5/dist/types/panel.d.ts`)**

Findings (already folded into this plan — implement as written):
- `PanelHost.exec(command: string, options?: ExecOptions): Promise<ExecResult>` exists; requires `"filesystem": true`.
- `ExecResult = { success: boolean; stdout: string; stderr: string; exitCode: number }`. The `exec.ts` adapter normalizes this directly.
- `ExecOptions = { cwd?; env?; timeout?; maxBuffer? }`. **`timeout` defaults to 60000ms** → `buildRunner` overrides with `BUILD_TIMEOUT_MS` (600000) and `BUILD_MAX_BUFFER` (64MB). `cwd` IS honored.
- `PanelExport = { component; gutterButton?; settingsComponent? }`; the exported `panels` record is keyed by the manifest panel `id` (so `panels['build-status']`). Full panel id at runtime is `${extensionId}.build-status`.
- `PanelHost.storage` is `ExtensionStorage` (`get` is **synchronous**, `set` returns a Promise) — matches `KeyValueStorage`.
- `PanelHost.files.readText` is sandboxed to the extension data dir, so it CANNOT read the user's custom config path — reading the config via `host.exec('type "<path>"')` is the correct approach.
- Test helper `extensionPanel(page, extensionId, panelId)` exists (uses `data-extension-id` + `data-panel`).

No action needed for this step beyond awareness.

- [ ] **Step 4: Set tsconfig for JSX**

Set `tsconfig.json` to:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": false,
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src/**/*"]
}
```

- [ ] **Step 5: Point Vite at the tsx entry**

Set `vite.config.ts` to:

```ts
import { defineConfig } from 'vite';
import { createExtensionConfig } from '@nimbalyst/extension-sdk/vite';

export default defineConfig(createExtensionConfig({
  entry: './src/index.tsx',
}));
```

- [ ] **Step 6: Add vitest config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

- [ ] **Step 7: Update the manifest**

Set `manifest.json` to:

```json
{
  "id": "com.developer.build-my-nimbalyst-extension",
  "name": "Build My Nimbalyst Extension",
  "version": "1.0.0",
  "description": "Visual Studio / Revit add-in build status dashboard",
  "main": "dist/index.js",
  "styles": "dist/index.css",
  "apiVersion": "1.0.0",
  "permissions": { "filesystem": true },
  "contributions": {
    "panels": [
      {
        "id": "build-status",
        "title": "Builds",
        "icon": "build",
        "placement": "fullscreen",
        "aiSupported": false
      }
    ]
  }
}
```

- [ ] **Step 8: Stub panel + entry**

Delete `src/index.ts`. Create `src/components/BuildsPanel.tsx`:

```tsx
import React from 'react';

interface Props { host: unknown }

export function BuildsPanel(_props: Props) {
  return <div style={{ padding: 16 }} data-testid="builds-panel">Builds panel loaded.</div>;
}
```

Create `src/index.tsx`:

```tsx
import { BuildsPanel } from './components/BuildsPanel';
import './styles.css';

export const panels = {
  'build-status': { component: BuildsPanel },
};

export function activate() {
  console.log('Build status panel activated');
}

export function deactivate() {
  console.log('Build status panel deactivated');
}
```

Create an empty `src/styles.css` (filled in Task 11):

```css
/* Build status panel styles -- filled in Task 11 */
```

- [ ] **Step 9: Build, install, and verify the panel registers**

Run MCP tool `extension_reload` with `extensionId: "com.developer.build-my-nimbalyst-extension"` and `path` = project root.
Then `extension_get_status` for the same id.
Expected: status shows loaded with no load errors and a `build-status` panel contribution. Open the panel from Nimbalyst's panel launcher and confirm "Builds panel loaded." renders (use `capture_editor_screenshot`).

- [ ] **Step 10: Checkpoint**

Confirm: `npm install` succeeded, `extension_get_status` is clean, panel renders. Note the Step-3 findings.

---

## Task 2: `types.ts` — shared interfaces

**Files:**
- Create: `src/types.ts`

- [ ] **Step 1: Write the types**

```ts
export interface RepoConfig {
  id: string;
  label: string;
  workingDir: string;
  solution: string;
  executable: 'dotnet' | 'msbuild';
  git: boolean;
  baseArgs: string[];
  years: number[];
}

export interface BuildsConfigDefaults {
  isRepackable: boolean;
  generateDocumentationFile: boolean;
}

export interface BuildsConfig {
  repos: RepoConfig[];
  defaults: BuildsConfigDefaults;
}

export interface BuildOptions {
  isRepackable: boolean;
  generateDocumentationFile: boolean;
}

export interface EffectiveProperties {
  isRepackable: boolean;
  deployAddin: boolean;
  generateDocumentationFile: boolean;
}

export interface BuildCommand {
  executable: string;
  args: string[];          // one entry per argument, for the preview chips
  commandString: string;   // what we hand to host.exec
  cwd: string;
  configuration: string;   // e.g. "Debug.R26"
}

export interface NormalizedExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface ExecRunOptions {
  cwd?: string;
  timeout?: number;    // ms; host default is only 60000 — builds MUST override
  maxBuffer?: number;  // bytes; host default 10MB
}

export type ExecFn = (
  command: string,
  options?: ExecRunOptions,
) => Promise<NormalizedExecResult>;

export interface ParsedLog {
  warnings: number;
  errors: number;
  warningLines: string[];
  errorLines: string[];
  summary: string;
}

export interface BuildState {
  status: 'success' | 'failed' | 'not-built';
  warnings: number;
  errors: number;
  durationMs: number;
  finishedAt: string | null;
  builtCommit: string | null;
  deployed: boolean;
  deployedAt: string | null;
}

export interface GitStatus {
  head: string | null;
  dirty: boolean;
  available: boolean;
}

export interface RowViewModel {
  year: number;
  release: string;                 // "R26"
  configuration: string;           // "Debug.R26"
  sourceChanged: boolean | null;   // null = git unavailable
  build: BuildState;
  outputCurrent: boolean | null;   // null = never built or git unavailable
  deployed: boolean;
  deployStale: boolean;
  lastDeployed: string | null;
}
```

- [ ] **Step 2: Checkpoint**

Run: `npx tsc --noEmit`
Expected: no errors.

---

## Task 3: `rules.ts` — configuration & command derivation (TDD)

**Files:**
- Create: `src/rules.ts`
- Test: `src/rules.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import {
  deriveConfiguration, releaseLabel, effectiveProperties,
  isGenerateDocToggleEnabled, buildCommand,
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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/rules.test.ts`
Expected: FAIL ("Cannot find module './rules'").

- [ ] **Step 3: Implement `rules.ts`**

```ts
import type { BuildOptions, EffectiveProperties, RepoConfig, BuildCommand } from './types';

function yy(year: number): string {
  return String(year).slice(-2).padStart(2, '0');
}

export function deriveConfiguration(year: number): string {
  return `Debug.R${yy(year)}`;
}

export function releaseLabel(year: number): string {
  return `R${yy(year)}`;
}

export function effectiveProperties(opts: BuildOptions): EffectiveProperties {
  const isRepackable = opts.isRepackable;
  return {
    isRepackable,
    deployAddin: isRepackable,
    generateDocumentationFile: isRepackable ? false : opts.generateDocumentationFile,
  };
}

export function isGenerateDocToggleEnabled(opts: BuildOptions): boolean {
  return !opts.isRepackable;
}

export function quoteArg(arg: string): string {
  return /\s/.test(arg) ? `"${arg}"` : arg;
}

export function buildCommand(repo: RepoConfig, year: number, opts: BuildOptions): BuildCommand {
  const configuration = deriveConfiguration(year);
  const props = effectiveProperties(opts);
  const args = [
    'build',
    repo.solution,
    '--configuration', configuration,
    ...repo.baseArgs,
    `/p:GenerateDocumentationFile=${props.generateDocumentationFile}`,
    `/p:IsRepackable=${props.isRepackable}`,
    `/p:DeployAddin=${props.deployAddin}`,
  ];
  const commandString = [repo.executable, ...args.map(quoteArg)].join(' ');
  return { executable: repo.executable, args, commandString, cwd: repo.workingDir, configuration };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/rules.test.ts`
Expected: PASS (all cases).

- [ ] **Step 5: Checkpoint** — `npx tsc --noEmit` clean.

---

## Task 4: `logParse.ts` — build output parsing (TDD)

**Files:**
- Create: `src/logParse.ts`
- Test: `src/logParse.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/logParse.test.ts`
Expected: FAIL ("Cannot find module './logParse'").

- [ ] **Step 3: Implement `logParse.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/logParse.test.ts`
Expected: PASS.

- [ ] **Step 5: Checkpoint** — `npx tsc --noEmit` clean.

---

## Task 5: `config.ts` — parse & validate `.builds.json` (TDD)

**Files:**
- Create: `src/config.ts`
- Test: `src/config.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/config.test.ts`
Expected: FAIL ("Cannot find module './config'").

- [ ] **Step 3: Implement `config.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/config.test.ts`
Expected: PASS.

- [ ] **Step 5: Checkpoint** — `npx tsc --noEmit` clean.

---

## Task 6: `exec.ts` — normalize host.exec (TDD)

**Files:**
- Create: `src/exec.ts`
- Test: `src/exec.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { normalizeExecResult, makeHostExec } from './exec';

describe('normalizeExecResult', () => {
  it('passes through {stdout,stderr,exitCode}', () => {
    expect(normalizeExecResult({ stdout: 'a', stderr: 'b', exitCode: 2 }))
      .toEqual({ stdout: 'a', stderr: 'b', exitCode: 2 });
  });
  it('maps {output, code}', () => {
    expect(normalizeExecResult({ output: 'a', code: 1 }))
      .toEqual({ stdout: 'a', stderr: '', exitCode: 1 });
  });
  it('maps a bare string', () => {
    expect(normalizeExecResult('hello')).toEqual({ stdout: 'hello', stderr: '', exitCode: 0 });
  });
  it('maps {success:false} to exit 1', () => {
    expect(normalizeExecResult({ success: false }).exitCode).toBe(1);
  });
  it('handles null', () => {
    expect(normalizeExecResult(null)).toEqual({ stdout: '', stderr: '', exitCode: 0 });
  });
});

describe('makeHostExec', () => {
  it('calls host.exec and normalizes', async () => {
    const calls: any[] = [];
    const host = { exec: async (c: string, o?: any) => { calls.push([c, o]); return { stdout: 'ok', exitCode: 0 }; } };
    const exec = makeHostExec(host);
    const r = await exec('git status', { cwd: 'C:\\x' });
    expect(r).toEqual({ stdout: 'ok', stderr: '', exitCode: 0 });
    expect(calls[0]).toEqual(['git status', { cwd: 'C:\\x' }]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/exec.test.ts`
Expected: FAIL ("Cannot find module './exec'").

- [ ] **Step 3: Implement `exec.ts`**

```ts
import type { ExecFn, NormalizedExecResult, ExecRunOptions } from './types';

export interface ExecCapableHost {
  exec(command: string, options?: ExecRunOptions): Promise<unknown>;
}

export function normalizeExecResult(raw: any): NormalizedExecResult {
  if (raw == null) return { stdout: '', stderr: '', exitCode: 0 };
  if (typeof raw === 'string') return { stdout: raw, stderr: '', exitCode: 0 };
  const stdout = raw.stdout ?? raw.output ?? raw.out ?? '';
  const stderr = raw.stderr ?? raw.err ?? '';
  const exitCode = raw.exitCode ?? raw.code ?? (raw.success === false ? 1 : 0);
  return { stdout: String(stdout), stderr: String(stderr), exitCode: Number(exitCode) || 0 };
}

export function makeHostExec(host: ExecCapableHost): ExecFn {
  return async (command, options) => normalizeExecResult(await host.exec(command, options));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/exec.test.ts`
Expected: PASS.

- [ ] **Step 5: Checkpoint** — `npx tsc --noEmit` clean.

---

## Task 7: `git.ts` — git status + change detection (TDD)

**Files:**
- Create: `src/git.ts`
- Test: `src/git.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { getGitStatus, isSourceChanged } from './git';
import type { ExecFn, NormalizedExecResult } from './types';

function fakeExec(map: Record<string, NormalizedExecResult>): ExecFn {
  return async (cmd) => map[cmd] ?? { stdout: '', stderr: '', exitCode: 0 };
}

describe('getGitStatus', () => {
  it('reads HEAD and dirty flag with git -C', async () => {
    const exec = fakeExec({
      'git -C "C:\\dev\\Sln" rev-parse HEAD': { stdout: 'abc123\n', stderr: '', exitCode: 0 },
      'git -C "C:\\dev\\Sln" status --porcelain': { stdout: ' M file.cs\n', stderr: '', exitCode: 0 },
    });
    expect(await getGitStatus(exec, 'C:\\dev\\Sln')).toEqual({ head: 'abc123', dirty: true, available: true });
  });

  it('reports unavailable when rev-parse fails', async () => {
    const exec = fakeExec({
      'git -C "C:\\dev\\Sln" rev-parse HEAD': { stdout: '', stderr: 'not a repo', exitCode: 128 },
    });
    expect(await getGitStatus(exec, 'C:\\dev\\Sln')).toEqual({ head: null, dirty: false, available: false });
  });
});

describe('isSourceChanged', () => {
  it('null when git unavailable', () => {
    expect(isSourceChanged({ head: null, dirty: false, available: false }, 'abc')).toBeNull();
  });
  it('true when dirty', () => {
    expect(isSourceChanged({ head: 'abc', dirty: true, available: true }, 'abc')).toBe(true);
  });
  it('true when never built', () => {
    expect(isSourceChanged({ head: 'abc', dirty: false, available: true }, null)).toBe(true);
  });
  it('compares HEAD to built commit', () => {
    expect(isSourceChanged({ head: 'abc', dirty: false, available: true }, 'abc')).toBe(false);
    expect(isSourceChanged({ head: 'def', dirty: false, available: true }, 'abc')).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/git.test.ts`
Expected: FAIL ("Cannot find module './git'").

- [ ] **Step 3: Implement `git.ts`**

```ts
import type { ExecFn, GitStatus } from './types';

export async function getGitStatus(exec: ExecFn, cwd: string): Promise<GitStatus> {
  const dir = `"${cwd}"`;
  try {
    const head = await exec(`git -C ${dir} rev-parse HEAD`);
    if (head.exitCode !== 0) return { head: null, dirty: false, available: false };
    const status = await exec(`git -C ${dir} status --porcelain`);
    return {
      head: head.stdout.trim() || null,
      dirty: status.stdout.trim().length > 0,
      available: true,
    };
  } catch {
    return { head: null, dirty: false, available: false };
  }
}

export function isSourceChanged(git: GitStatus, builtCommit: string | null): boolean | null {
  if (!git.available) return null;
  if (git.dirty) return true;
  if (!builtCommit) return true;
  return git.head !== builtCommit;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/git.test.ts`
Expected: PASS.

- [ ] **Step 5: Checkpoint** — `npx tsc --noEmit` clean.

---

## Task 8: `buildRunner.ts` — run a build (TDD)

**Files:**
- Create: `src/buildRunner.ts`
- Test: `src/buildRunner.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { runBuild } from './buildRunner';
import type { ExecFn, BuildCommand } from './types';

const cmd: BuildCommand = {
  executable: 'dotnet',
  args: ['build', 'Sln.sln'],
  commandString: 'dotnet build Sln.sln',
  cwd: 'C:\\dev\\Sln',
  configuration: 'Debug.R26',
};

describe('runBuild', () => {
  it('marks success on exit 0 with no errors', async () => {
    const exec: ExecFn = async (c, o) => {
      expect(c).toBe('dotnet build Sln.sln');
      expect(o?.cwd).toBe('C:\\dev\\Sln');
      expect(o?.timeout).toBeGreaterThanOrEqual(600_000);
      return { stdout: 'Build succeeded.\n    1 Warning(s)\n    0 Error(s)', stderr: '', exitCode: 0 };
    };
    const r = await runBuild(exec, cmd);
    expect(r.success).toBe(true);
    expect(r.parsed.warnings).toBe(1);
    expect(r.parsed.errors).toBe(0);
    expect(r.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('marks failure on nonzero exit', async () => {
    const exec: ExecFn = async () => ({ stdout: 'x.cs: error CS0103: y\n    0 Warning(s)\n    1 Error(s)', stderr: '', exitCode: 1 });
    const r = await runBuild(exec, cmd);
    expect(r.success).toBe(false);
    expect(r.parsed.errors).toBe(1);
  });

  it('marks failure when errors parsed even if exit 0', async () => {
    const exec: ExecFn = async () => ({ stdout: 'a.cs: error CS1: z', stderr: '', exitCode: 0 });
    const r = await runBuild(exec, cmd);
    expect(r.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/buildRunner.test.ts`
Expected: FAIL ("Cannot find module './buildRunner'").

- [ ] **Step 3: Implement `buildRunner.ts`**

```ts
import type { ExecFn, BuildCommand, ParsedLog } from './types';
import { parseLog } from './logParse';

// The host's exec timeout defaults to 60s; real builds run minutes. Override.
export const BUILD_TIMEOUT_MS = 600_000;       // 10 minutes
export const BUILD_MAX_BUFFER = 64 * 1024 * 1024; // 64 MB of build log

export interface BuildRunResult {
  exitCode: number;
  durationMs: number;
  log: string;
  parsed: ParsedLog;
  success: boolean;
}

export async function runBuild(exec: ExecFn, cmd: BuildCommand): Promise<BuildRunResult> {
  const start = Date.now();
  const res = await exec(cmd.commandString, {
    cwd: cmd.cwd,
    timeout: BUILD_TIMEOUT_MS,
    maxBuffer: BUILD_MAX_BUFFER,
  });
  const durationMs = Date.now() - start;
  const parsed = parseLog(res.stdout, res.stderr);
  const log = `${res.stdout}\n${res.stderr}`.trim();
  const success = res.exitCode === 0 && parsed.errors === 0;
  return { exitCode: res.exitCode, durationMs, log, parsed, success };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/buildRunner.test.ts`
Expected: PASS.

- [ ] **Step 5: Checkpoint** — `npx tsc --noEmit` clean.

---

## Task 9: `storage.ts` + `status.ts` — state & row view models (TDD)

**Files:**
- Create: `src/storage.ts`
- Create: `src/status.ts`
- Test: `src/storage.test.ts`
- Test: `src/status.test.ts`

- [ ] **Step 1: Write the failing tests**

`src/storage.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { getBuildState, setBuildState, EMPTY_STATE } from './storage';
import type { BuildState } from './types';

function memStore() {
  const m = new Map<string, unknown>();
  return {
    get: <T>(k: string) => m.get(k) as T | undefined,
    set: async <T>(k: string, v: T) => { m.set(k, v); },
    _map: m,
  };
}

describe('storage', () => {
  it('returns EMPTY_STATE when nothing stored', () => {
    expect(getBuildState(memStore(), 'solution', 2026)).toEqual(EMPTY_STATE);
  });
  it('round-trips state under a (repo,year) key', async () => {
    const s = memStore();
    const state: BuildState = {
      status: 'success', warnings: 1, errors: 0, durationMs: 2000,
      finishedAt: '2026-06-15T00:00:00.000Z', builtCommit: 'abc',
      deployed: true, deployedAt: '2026-06-15T00:00:00.000Z',
    };
    await setBuildState(s, 'solution', 2026, state);
    expect(getBuildState(s, 'solution', 2026)).toEqual(state);
    expect(s._map.has('build:solution:2026')).toBe(true);
  });
});
```

`src/status.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildRow } from './status';
import { EMPTY_STATE } from './storage';
import type { BuildState, GitStatus } from './types';

const gitClean: GitStatus = { head: 'abc', dirty: false, available: true };
const gitNone: GitStatus = { head: null, dirty: false, available: false };

const built: BuildState = {
  status: 'success', warnings: 0, errors: 0, durationMs: 1000,
  finishedAt: '2026-06-15T00:00:00.000Z', builtCommit: 'abc',
  deployed: true, deployedAt: '2026-06-15T00:00:00.000Z',
};

describe('buildRow', () => {
  it('derives labels', () => {
    const row = buildRow(2026, EMPTY_STATE, gitNone);
    expect(row.release).toBe('R26');
    expect(row.configuration).toBe('Debug.R26');
  });
  it('not-built + no git => unknown current', () => {
    const row = buildRow(2026, EMPTY_STATE, gitNone);
    expect(row.sourceChanged).toBeNull();
    expect(row.outputCurrent).toBeNull();
    expect(row.deployed).toBe(false);
  });
  it('built at current commit => current, not stale', () => {
    const row = buildRow(2026, built, gitClean);
    expect(row.sourceChanged).toBe(false);
    expect(row.outputCurrent).toBe(true);
    expect(row.deployStale).toBe(false);
    expect(row.lastDeployed).toBe('2026-06-15T00:00:00.000Z');
  });
  it('built then source changed => stale deploy', () => {
    const row = buildRow(2026, built, { head: 'def', dirty: false, available: true });
    expect(row.sourceChanged).toBe(true);
    expect(row.outputCurrent).toBe(false);
    expect(row.deployStale).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/storage.test.ts src/status.test.ts`
Expected: FAIL ("Cannot find module './storage'" / './status').

- [ ] **Step 3: Implement `storage.ts`**

```ts
import type { BuildState } from './types';

export interface KeyValueStorage {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): Promise<void>;
}

const key = (repoId: string, year: number) => `build:${repoId}:${year}`;

export const EMPTY_STATE: BuildState = {
  status: 'not-built', warnings: 0, errors: 0, durationMs: 0,
  finishedAt: null, builtCommit: null, deployed: false, deployedAt: null,
};

export function getBuildState(storage: KeyValueStorage, repoId: string, year: number): BuildState {
  return storage.get<BuildState>(key(repoId, year)) ?? EMPTY_STATE;
}

export function setBuildState(
  storage: KeyValueStorage, repoId: string, year: number, state: BuildState,
): Promise<void> {
  return storage.set(key(repoId, year), state);
}
```

- [ ] **Step 4: Implement `status.ts`**

```ts
import type { BuildState, GitStatus, RowViewModel } from './types';
import { deriveConfiguration, releaseLabel } from './rules';
import { isSourceChanged } from './git';

export function buildRow(year: number, state: BuildState, git: GitStatus): RowViewModel {
  const sourceChanged = isSourceChanged(git, state.builtCommit);
  const outputCurrent =
    state.status === 'not-built' || sourceChanged === null ? null : !sourceChanged;
  const deployStale = state.deployed && sourceChanged === true;
  return {
    year,
    release: releaseLabel(year),
    configuration: deriveConfiguration(year),
    sourceChanged,
    build: state,
    outputCurrent,
    deployed: state.deployed,
    deployStale,
    lastDeployed: state.deployedAt,
  };
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/storage.test.ts src/status.test.ts`
Expected: PASS.

- [ ] **Step 6: Checkpoint** — `npx vitest run` (all suites green) and `npx tsc --noEmit` clean.

---

## Task 10: Presentational components

**Files:**
- Create: `src/components/CommandPreviewCard.tsx`
- Create: `src/components/StatusTable.tsx`
- Create: `src/components/LogTabs.tsx`
- Create: `src/components/BuildPanelCard.tsx`

These are pure prop-driven components (no data loading). Verified visually in Task 11.

- [ ] **Step 1: `CommandPreviewCard.tsx`**

```tsx
import React from 'react';
import type { BuildCommand } from '../types';

export function CommandPreviewCard({ cmd }: { cmd: BuildCommand | null }) {
  return (
    <div className="bs-card">
      <div className="bs-card-title">Command Preview</div>
      {!cmd ? (
        <div className="bs-muted">Select a repo and year.</div>
      ) : (
        <div className="bs-kv">
          <div className="bs-k">Executable</div>
          <div className="bs-v"><span className="bs-chip">{cmd.executable}</span></div>
          <div className="bs-k">Arguments</div>
          <div className="bs-v bs-args">
            {cmd.args.map((a, i) => <span className="bs-chip" key={i}>{a}</span>)}
          </div>
          <div className="bs-k">Working dir</div>
          <div className="bs-v"><code>{cmd.cwd}</code></div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: `StatusTable.tsx`**

```tsx
import React from 'react';
import type { RowViewModel } from '../types';

function rel(ts: string | null): string {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

function buildCell(row: RowViewModel): string {
  if (row.build.status === 'not-built') return 'Not built';
  const verb = row.build.status === 'success' ? 'Success' : 'Failed';
  return `${verb} · ${row.build.warnings} warnings · ${row.build.errors} errors`;
}

function tri(value: boolean | null, trueGlyph: string, falseGlyph: string): string {
  if (value === null) return '—';
  return value ? trueGlyph : falseGlyph;
}

export function StatusTable({
  rows, busyYear, onBuild,
}: {
  rows: RowViewModel[];
  busyYear: number | null;
  onBuild: (year: number) => void;
}) {
  return (
    <div className="bs-card">
      <div className="bs-card-title">Build / Deploy Status By Revit Year</div>
      <table className="bs-table">
        <thead>
          <tr>
            <th>Release</th><th>Configuration</th><th>Source Changed</th>
            <th>Last Build</th><th>Output Current</th><th>Deployed</th>
            <th>Last Deployed</th><th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.year} className={r.build.status === 'failed' ? 'bs-row-fail' : ''}>
              <td>{r.release} · {r.year}</td>
              <td>{r.configuration}</td>
              <td>{tri(r.sourceChanged, 'changed', 'no')}</td>
              <td>{buildCell(r)}</td>
              <td>{r.build.status === 'not-built' ? '—' : tri(r.outputCurrent, '✓', '⚠ stale')}</td>
              <td>{!r.deployed ? '—' : (r.deployStale ? '⚠ stale' : '✓')}</td>
              <td>{rel(r.lastDeployed)}</td>
              <td>
                <button className="bs-btn" disabled={busyYear !== null} onClick={() => onBuild(r.year)}>
                  {busyYear === r.year ? 'Building…' : 'Build'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 3: `LogTabs.tsx`**

```tsx
import React, { useState } from 'react';
import type { ParsedLog } from '../types';

type Tab = 'we' | 'full' | 'diag' | 'summary';

export function LogTabs({ parsed, log }: { parsed: ParsedLog | null; log: string }) {
  const [tab, setTab] = useState<Tab>('we');
  const tabs: [Tab, string][] = [
    ['we', 'Warnings / Errors'], ['full', 'Full Log'], ['diag', 'Diagnostics'], ['summary', 'Summary'],
  ];
  return (
    <div className="bs-card">
      <div className="bs-tabs">
        {tabs.map(([id, label]) => (
          <button key={id} className={`bs-tab ${tab === id ? 'bs-tab-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="bs-log">
        {!parsed && !log && <div className="bs-muted">No build run yet.</div>}
        {tab === 'we' && parsed && (
          <>
            {parsed.errorLines.map((l, i) => <div key={`e${i}`} className="bs-log-error">{l}</div>)}
            {parsed.warningLines.map((l, i) => <div key={`w${i}`} className="bs-log-warn">{l}</div>)}
            {parsed.errorLines.length === 0 && parsed.warningLines.length === 0 &&
              <div className="bs-muted">No warnings or errors.</div>}
          </>
        )}
        {tab === 'full' && <pre className="bs-pre">{log || '(empty)'}</pre>}
        {tab === 'diag' && parsed && (
          <pre className="bs-pre">{JSON.stringify(
            { warnings: parsed.warnings, errors: parsed.errors }, null, 2)}</pre>
        )}
        {tab === 'summary' && parsed && <div>{parsed.summary}</div>}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: `BuildPanelCard.tsx`**

```tsx
import React from 'react';
import type { BuildsConfig, BuildOptions, BuildState } from '../types';
import { isGenerateDocToggleEnabled, effectiveProperties } from '../rules';

export function BuildPanelCard({
  config, repoId, year, opts, busy, state, onRepo, onYear, onOpts, onBuild,
}: {
  config: BuildsConfig;
  repoId: string;
  year: number;
  opts: BuildOptions;
  busy: boolean;
  state: BuildState;
  onRepo: (id: string) => void;
  onYear: (year: number) => void;
  onOpts: (o: BuildOptions) => void;
  onBuild: () => void;
}) {
  const repo = config.repos.find((r) => r.id === repoId);
  const docEnabled = isGenerateDocToggleEnabled(opts);
  const eff = effectiveProperties(opts);
  const statusText = state.status === 'not-built'
    ? 'Not built'
    : `${state.status === 'success' ? 'Success' : 'Failed'} · ${state.warnings} warnings · ${state.errors} errors`;

  return (
    <div className="bs-card">
      <div className="bs-card-title">Build Panel</div>

      <label className="bs-field">Repo
        <select value={repoId} onChange={(e) => onRepo(e.target.value)}>
          {config.repos.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </label>

      <label className="bs-field">Revit year
        <select value={year} onChange={(e) => onYear(Number(e.target.value))}>
          {repo?.years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </label>

      <div className="bs-chip bs-chip-accent">Configuration: Debug.R{String(year).slice(-2)}</div>

      <label className="bs-toggle">
        <input type="checkbox" checked={opts.isRepackable}
          onChange={(e) => onOpts({ ...opts, isRepackable: e.target.checked })} />
        IsRepackable
      </label>

      <label className={`bs-toggle ${docEnabled ? '' : 'bs-disabled'}`}>
        <input type="checkbox" disabled={!docEnabled}
          checked={eff.generateDocumentationFile}
          onChange={(e) => onOpts({ ...opts, generateDocumentationFile: e.target.checked })} />
        XML documentation (GenerateDocumentationFile)
      </label>

      <div className="bs-status">{statusText}{state.durationMs ? ` · ${(state.durationMs / 1000).toFixed(0)}s` : ''}</div>

      <button className="bs-btn bs-btn-primary" disabled={busy} onClick={onBuild}>
        {busy ? 'Building…' : 'Build Selected Year'}
      </button>
    </div>
  );
}
```

- [ ] **Step 5: Checkpoint** — `npx tsc --noEmit` clean (note: `BuildsPanel` still the stub; these compile independently).

---

## Task 11: `BuildsPanel` container, styles, config-path UI

**Files:**
- Modify: `src/components/BuildsPanel.tsx`
- Modify: `src/styles.css`

- [ ] **Step 1: Implement the container**

Replace `src/components/BuildsPanel.tsx` with:

```tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { makeHostExec } from '../exec';
import { parseConfig } from '../config';
import { buildCommand } from '../rules';
import { runBuild } from '../buildRunner';
import { getGitStatus } from '../git';
import { getBuildState, setBuildState, EMPTY_STATE } from '../storage';
import { buildRow } from '../status';
import type {
  BuildsConfig, RepoConfig, BuildOptions, BuildState, GitStatus, RowViewModel, ExecFn, ParsedLog,
} from '../types';
import { BuildPanelCard } from './BuildPanelCard';
import { CommandPreviewCard } from './CommandPreviewCard';
import { LogTabs } from './LogTabs';
import { StatusTable } from './StatusTable';

interface PanelHostLike {
  exec(command: string, options?: { cwd?: string }): Promise<unknown>;
  storage: { get<T>(k: string): T | undefined; set<T>(k: string, v: T): Promise<void> };
}

export function BuildsPanel({ host }: { host: PanelHostLike }) {
  const exec: ExecFn = useMemo(() => makeHostExec(host), [host]);

  const [configPath, setConfigPath] = useState<string>(() => host.storage.get<string>('configPath') ?? '');
  const [pathInput, setPathInput] = useState<string>(configPath);
  const [showConfig, setShowConfig] = useState<boolean>(!configPath);
  const [config, setConfig] = useState<BuildsConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  const [repoId, setRepoId] = useState<string>('');
  const [year, setYear] = useState<number>(0);
  const [opts, setOpts] = useState<BuildOptions>({ isRepackable: true, generateDocumentationFile: false });
  const [busyYear, setBusyYear] = useState<number | null>(null);
  const [git, setGit] = useState<GitStatus>({ head: null, dirty: false, available: false });
  const [states, setStates] = useState<Record<number, BuildState>>({});
  const [parsed, setParsed] = useState<ParsedLog | null>(null);
  const [log, setLog] = useState<string>('');

  const repo: RepoConfig | undefined = config?.repos.find((r) => r.id === repoId);

  const loadConfig = useCallback(async (path: string) => {
    if (!path) { setConfig(null); setConfigError('No config path set.'); return; }
    try {
      const res = await exec(`type "${path}"`);
      const parsedConfig = parseConfig(res.stdout);
      setConfig(parsedConfig);
      setConfigError(null);
      const first = parsedConfig.repos[0];
      setRepoId(first.id);
      setYear(first.years[first.years.length - 1]);
      setOpts({
        isRepackable: parsedConfig.defaults.isRepackable,
        generateDocumentationFile: parsedConfig.defaults.generateDocumentationFile,
      });
      setShowConfig(false);
    } catch (e) {
      setConfig(null);
      setConfigError((e as Error).message);
    }
  }, [exec]);

  useEffect(() => { loadConfig(configPath); }, [loadConfig, configPath]);

  const refreshRepo = useCallback(async (r: RepoConfig) => {
    const next: Record<number, BuildState> = {};
    for (const y of r.years) next[y] = getBuildState(host.storage, r.id, y);
    setStates(next);
    setGit(r.git ? await getGitStatus(exec, r.workingDir) : { head: null, dirty: false, available: false });
  }, [exec, host.storage]);

  useEffect(() => { if (repo) refreshRepo(repo); }, [repo, refreshRepo]);

  const onBuild = useCallback(async (targetYear: number) => {
    if (!repo || busyYear !== null) return;
    setBusyYear(targetYear);
    try {
      const cmd = buildCommand(repo, targetYear, opts);
      const result = await runBuild(exec, cmd);
      const gitNow = repo.git ? await getGitStatus(exec, repo.workingDir) : git;
      const deployAddin = opts.isRepackable;
      const finishedAt = new Date().toISOString();
      const state: BuildState = {
        status: result.success ? 'success' : 'failed',
        warnings: result.parsed.warnings,
        errors: result.parsed.errors,
        durationMs: result.durationMs,
        finishedAt,
        builtCommit: gitNow.head,
        deployed: result.success && deployAddin,
        deployedAt: result.success && deployAddin ? finishedAt : null,
      };
      await setBuildState(host.storage, repo.id, targetYear, state);
      setStates((prev) => ({ ...prev, [targetYear]: state }));
      setGit(gitNow);
      setParsed(result.parsed);
      setLog(result.log);
    } finally {
      setBusyYear(null);
    }
  }, [repo, opts, exec, busyYear, git, host.storage]);

  const rows: RowViewModel[] = repo ? repo.years.map((y) => buildRow(y, states[y] ?? EMPTY_STATE, git)) : [];
  const currentCmd = repo && year ? buildCommand(repo, year, opts) : null;
  const currentState = (year && states[year]) ? states[year] : EMPTY_STATE;

  return (
    <div className="bs-root" data-testid="builds-panel">
      <header className="bs-header">
        <h1>Builds</h1>
        <button className="bs-btn" onClick={() => setShowConfig((s) => !s)}>⚙ Config</button>
      </header>

      {showConfig && (
        <div className="bs-card">
          <div className="bs-card-title">Config file path</div>
          <div className="bs-config-row">
            <input className="bs-input" value={pathInput} placeholder="C:\\path\\to\\.builds.json"
              onChange={(e) => setPathInput(e.target.value)} />
            <button className="bs-btn bs-btn-primary" onClick={async () => {
              await host.storage.set('configPath', pathInput);
              setConfigPath(pathInput);
            }}>Save & Load</button>
          </div>
          {configError && <div className="bs-error">{configError}</div>}
        </div>
      )}

      {!config && !showConfig && (
        <div className="bs-card"><div className="bs-error">{configError ?? 'No config loaded.'}</div></div>
      )}

      {config && repo && (
        <>
          <div className="bs-grid">
            <BuildPanelCard
              config={config} repoId={repoId} year={year} opts={opts}
              busy={busyYear !== null} state={currentState}
              onRepo={(id) => setRepoId(id)}
              onYear={(y) => setYear(y)}
              onOpts={setOpts}
              onBuild={() => onBuild(year)}
            />
            <CommandPreviewCard cmd={currentCmd} />
          </div>
          <LogTabs parsed={parsed} log={log} />
          <StatusTable rows={rows} busyYear={busyYear} onBuild={onBuild} />
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Fill in `styles.css`**

```css
.bs-root { padding: 16px; color: var(--nim-text); background: var(--nim-bg); height: 100%; overflow: auto; box-sizing: border-box; }
.bs-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.bs-header h1 { font-size: 18px; margin: 0; }
.bs-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.bs-card { background: var(--nim-bg-secondary); border: 1px solid var(--nim-border); border-radius: 8px; padding: 12px; margin-bottom: 12px; }
.bs-card-title { text-transform: uppercase; font-size: 11px; letter-spacing: .05em; color: var(--nim-text-muted); margin-bottom: 10px; }
.bs-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--nim-text-muted); margin-bottom: 10px; }
.bs-field select, .bs-input { background: var(--nim-bg-tertiary); color: var(--nim-text); border: 1px solid var(--nim-border); border-radius: 6px; padding: 6px 8px; }
.bs-toggle { display: flex; align-items: center; gap: 8px; font-size: 13px; margin-bottom: 8px; }
.bs-disabled { opacity: .5; }
.bs-status { font-size: 12px; color: var(--nim-text-muted); margin: 10px 0; }
.bs-btn { background: var(--nim-bg-tertiary); color: var(--nim-text); border: 1px solid var(--nim-border); border-radius: 6px; padding: 6px 12px; cursor: pointer; }
.bs-btn:hover { background: var(--nim-bg-hover); }
.bs-btn:disabled { opacity: .5; cursor: default; }
.bs-btn-primary { border-color: var(--nim-primary); color: var(--nim-primary); }
.bs-chip { display: inline-block; background: var(--nim-bg-tertiary); border: 1px solid var(--nim-border); border-radius: 4px; padding: 2px 8px; margin: 2px; font-family: monospace; font-size: 12px; }
.bs-chip-accent { border-color: var(--nim-primary); color: var(--nim-primary); }
.bs-kv { display: grid; grid-template-columns: 110px 1fr; gap: 6px 10px; font-size: 12px; }
.bs-k { color: var(--nim-text-muted); }
.bs-args { display: flex; flex-wrap: wrap; }
.bs-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--nim-border); margin-bottom: 8px; }
.bs-tab { background: none; border: none; color: var(--nim-text-muted); padding: 6px 10px; cursor: pointer; }
.bs-tab-active { color: var(--nim-text); border-bottom: 2px solid var(--nim-primary); }
.bs-log { font-size: 12px; min-height: 80px; }
.bs-pre { white-space: pre-wrap; font-family: monospace; font-size: 12px; }
.bs-log-error { color: #f87171; font-family: monospace; }
.bs-log-warn { color: #fbbf24; font-family: monospace; }
.bs-muted { color: var(--nim-text-faint); }
.bs-error { color: #f87171; }
.bs-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.bs-table th { text-align: left; color: var(--nim-text-muted); font-weight: 500; padding: 6px 8px; border-bottom: 1px solid var(--nim-border); }
.bs-table td { padding: 6px 8px; border-bottom: 1px solid var(--nim-border); }
.bs-row-fail td { color: #f87171; }
.bs-config-row { display: flex; gap: 8px; }
.bs-config-row .bs-input { flex: 1; }
```

- [ ] **Step 3: Reload and verify visually**

Run MCP `extension_reload` (id + path), then open the Builds panel.
With no config set, the ⚙ Config row shows. Use `capture_editor_screenshot`.
Expected: header "Builds", config input visible, no console errors (`get_renderer_debug_logs`).

- [ ] **Step 4: Checkpoint** — `npx vitest run` all green; `npx tsc --noEmit` clean; panel renders without errors.

---

## Task 12: Sample config + docs + end-to-end smoke

**Files:**
- Create: `.builds.sample.json`
- Modify: `README.md`
- Create/Modify: `tests/basics.spec.ts`

- [ ] **Step 1: Write the sample config**

`.builds.sample.json`:

```json
{
  "repos": [
    {
      "id": "solution",
      "label": "AccoRevit Addin Solution",
      "workingDir": "C:\\dev\\AccoRevit.Addin.Solution",
      "solution": "AccoRevit.Addin.Solution.sln",
      "executable": "dotnet",
      "git": true,
      "baseArgs": ["/v:minimal", "/nologo"],
      "years": [2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027]
    }
  ],
  "defaults": { "isRepackable": true, "generateDocumentationFile": false }
}
```

- [ ] **Step 2: Document usage in `README.md`**

Append a "Build Status Panel" section explaining: copy `.builds.sample.json` to a real path, edit `workingDir`/`solution`/`years`, open the **Builds** panel, click **⚙ Config**, paste the path, **Save & Load**. Note the toggle rules (IsRepackable→DeployAddin; GenerateDocumentationFile disabled when repackable) and that the build's own MSBuild target performs the AppData deploy.

- [ ] **Step 3: Replace the editor smoke test with a panel smoke test**

`tests/basics.spec.ts`:

```ts
import { test, ex


FilesAgent

archiveArchive Sessiondock_to_right


pect, extensionPanel } from '@nimbalyst/extension-sdk/testing';

test.describe('Build status panel', () => {
  test('panel renders', async ({ page }) => {
    const panel = extensionPanel(page, 'com.developer.build-my-nimbalyst-extension', 'build-status');
    await expect(panel.locator('[data-testid="builds-panel"]')).toBeVisible({ timeout: 5000 });
  });
});
```

- [ ] **Step 4: Run the smoke test**

First open the panel in Nimbalyst, then run MCP `extension_test_run` with `testFile` = absolute path to `tests/basics.spec.ts`.
Expected: PASS (panel visible).

- [ ] **Step 5: (Optional, real build) verify host.exec contract live**

If a real solution is available, set the config path to a real `.builds.json`, pick a year, click **Build Selected Year**, and confirm: the command preview matches, the build runs, warnings/errors populate, and the status row updates. Confirm `host.exec` honored `cwd` and the command string ran. If `cwd` was ignored, change `runBuild`/`makeHostExec` to prefix a `cd` (per the shell found in Task 1 Step 3) and re-run.

- [ ] **Step 6: Final checkpoint**

Run: `npx vitest run`
Expected: all suites pass.
Run MCP `extension_get_status` → loaded, no errors.
Confirm the panel renders and (if exercised) a build completes end-to-end.

---

## Self-Review Notes (author)

- **Spec coverage:** Panel + `host.exec` (T1, T11); `filesystem` permission (T1); config file at custom path (T11 ⚙ Config, T5 parse); Debug-only derived `Debug.R{yy}` + year combo (T3, T11); IsRepackable/DeployAddin/GenerateDocumentationFile rules (T3); command + native-arg preview (T3, T10); git change detection (T7); trusted deploy status (T11 `onBuild`, T9 `buildRow`); per-(repo,year) persistence (T9); log tabs (T10); status table (T10); sample-first (T12); error/empty states (T11); unit + smoke tests (T3–T9, T12).
- **Type consistency:** all modules import shared types from `src/types.ts`; `KeyValueStorage`/`ExecCapableHost`/`PanelHostLike` are structurally compatible with `ExtensionStorage`/`PanelHost`.
- **Open items deferred to runtime (T1 Step 3, T12 Step 5):** exact `ExecOptions`/`ExecResult` fields and `cwd` honoring; `panels` export keying. Code is decoupled via the `exec.ts` adapter and `git -C` (no cwd dependency for git).
- **Out of scope (v1):** Release configs, AppData folder inspection, sln auto-discovery, independent DeployAddin toggle.
```