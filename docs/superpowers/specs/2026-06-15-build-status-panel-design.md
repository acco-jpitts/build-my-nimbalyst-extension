# Build Status Panel — Design Spec

**Date:** 2026-06-15
**Extension:** `com.developer.build-my-nimbalyst-extension`
**Status:** Approved design, pending implementation plan

## 1. Summary

A Nimbalyst **Panel** that lets the user select build options for a Visual
Studio / Revit add-in solution and run real builds, then shows per-configuration
build and deploy status — a working dashboard modeled on the user's screenshot.

Builds run as **console commands** through `host.exec` (`dotnet build …`). The
build itself performs deployment (via the solution's own MSBuild targets); the
panel only passes the right `/p:` properties and reports status.

## 2. Decisions (locked)

| Decision | Choice |
| --- | --- |
| View type | **Panel** (not custom editor) — only `PanelHost` exposes `exec` |
| Execution | Real builds via `host.exec` console commands |
| Build modules | No backend module (blocked for dev-install in packaged Nimbalyst) |
| Permissions | `permissions: { filesystem: true }` (gates `host.exec`) |
| Data source | A `.builds.json` config file the user defines |
| Config location | **Custom path**, set in panel settings, stored in `ExtensionStorage` |
| Scope | Full: build **and** deploy tracking |
| Build types | **Debug only** — no Debug/Release toggle |
| Configuration name | Derived, fixed pattern `Debug.R{yy}` (`{yy}` = last 2 digits of year) |
| Year selection | **Combo box**, populated from the repo's `years` |
| Year range (sample) | 2020–2027 |
| Change detection | **Git** (HEAD vs last-built commit + working-tree dirty) |
| Deploy status | **Trusted from build result** (no AppData folder inspection) |
| Deploy mechanism | The **build** copies to AppData (solution's MSBuild target), not the panel |
| v1 wire-up | **Sample config first** (placeholder paths, no real builds during dev) |

## 3. Architecture

```
BuildsPanel (PanelHostProps)
├── reads config file (host.exec → Get-Content) ── config.ts
├── derives configuration + args from toggles ─── rules.ts        (pure)
├── runs build (host.exec) ───────────────────── buildRunner.ts
│     └── parses log → warnings/errors/summary ── logParse.ts     (pure)
├── git status (host.exec) ───────────────────── git.ts
├── persists per-(repo,year) status ──────────── storage.ts (ExtensionStorage)
└── UI
      ├── BuildPanelCard      (repo, year, toggles, status, Build Selected)
      ├── CommandPreviewCard  (executable + argument chips + working dir)
      ├── LogTabs             (Warnings/Errors · Full Log · Diagnostics · Summary)
      └── StatusTable         (one row per year)
```

`rules.ts` and `logParse.ts` are pure and have no I/O, so they are unit-tested
directly. `git.ts` and `buildRunner.ts` take the `exec` function as an injected
dependency, so tests pass a fake exec and never invoke real `dotnet`/`git`.

## 4. Config file schema (`.builds.json`)

```jsonc
{
  "repos": [
    {
      "id": "solution",
      "label": "AccoRevit Addin Solution",
      "workingDir": "C:\\dev\\AccoRevit.Addin.Solution",
      "solution": "AccoRevit.Addin.Solution.sln",
      "executable": "dotnet",            // "dotnet" | "msbuild"
      "git": true,                        // enable git change detection
      "baseArgs": ["/v:minimal", "/nologo"],
      "years": [2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027]
    }
  ],
  "defaults": {
    "isRepackable": true,
    "generateDocumentationFile": false
  }
}
```

- Build type is always `Debug`; the configuration pattern `Debug.R{yy}` is fixed
  in code and is **not** configurable.
- `years` populates the year combo box. The "Repo" dropdown selects among
  `repos[]`.
- If the file is missing or invalid, the panel shows an empty state with the
  parse error and a prompt to set/fix the config path.

## 5. Configuration derivation

```
configuration(year) = "Debug.R" + String(year).slice(-2)
//  2026 → "Debug.R26"   2027 → "Debug.R27"   2020 → "Debug.R20"
```

Implemented in `rules.ts` as a pure function and unit-tested across the full
2020–2027 range.

## 6. Property / toggle dependency rules

Two user-facing toggles plus one derived property. Encoded as pure logic in
`rules.ts`:

| Effective property | `IsRepackable = true` | `IsRepackable = false` |
| --- | --- | --- |
| `IsRepackable` | `true` (toggle on) | `false` (toggle off) |
| `DeployAddin` (derived, not a separate toggle) | `true` → build auto-deploys | `false` → never deploys |
| `GenerateDocumentationFile` toggle | forced `false`, control **disabled** | **enabled**, user choice (default `false`) |

Notes:
- `DeployAddin` mirrors `IsRepackable`. There is no independent "build repackable
  but skip deploy" toggle (per approved design). Adding one later is a localized
  change to `rules.ts` + one UI control.
- This diverges intentionally from the screenshot, which showed
  `IsRepackable=true` together with `GenerateDocumentationFile=true`. The rules
  above supersede the screenshot.

## 7. Build command

```
<executable> build <solution> --configuration "Debug.R{yy}" <baseArgs...> \
  /p:GenerateDocumentationFile=<bool> \
  /p:IsRepackable=<bool> \
  /p:DeployAddin=<bool>
```

- Working directory = `repo.workingDir`.
- The **Command Preview** card renders each argument as a separate chip,
  reproducing the screenshot's "native argument passing" panel.
- Argument passing: prefer a native args array if `ExecOptions` supports one;
  otherwise build a correctly quoted command string. (`Debug.R26` has no space,
  but quoting is kept defensive in case `baseArgs` or paths contain spaces.)
- One build runs at a time. While a build is in flight, other Build buttons are
  disabled.

## 8. Git change detection & status derivation

Per repo where `git: true`, via `host.exec` in `repo.workingDir`:

- `git rev-parse HEAD` → current commit SHA.
- `git status --porcelain` → working-tree dirty flag.

Per `(repoId, year)` the panel stores the **last-built commit SHA**. Derived
table columns:

| Column | Derivation |
| --- | --- |
| Source Changed | `HEAD ≠ lastBuiltSHA` **or** working tree dirty |
| Last Build | stored `status` + `finishedAt` |
| Output Current | `true` when not source-changed since last build, else "stale" |
| Deployed to AppData | `true` when a deploying build (`DeployAddin=true`) last succeeded |
| Last Deployed | the deploying build's `finishedAt`; "stale" if source later changed |

If git is unavailable for a repo, change-detection columns render `—` rather
than erroring.

## 9. State persistence

`ExtensionStorage` (workspace-scoped), key `${repoId}:${year}`:

```ts
interface BuildState {
  status: 'success' | 'failed' | 'not-built';
  warnings: number;
  errors: number;
  durationMs: number;
  finishedAt: string;       // ISO timestamp
  builtCommit: string | null;
  deployed: boolean;
  deployedAt: string | null;
}
```

## 10. Log parsing (`logParse.ts`, pure)

Parse `host.exec` stdout/stderr into `{ warnings, errors, summary, fullLog }`:
- Count `warning XXXXX` / `error XXXXX` lines and/or read the MSBuild summary
  lines (`N Warning(s)`, `M Error(s)`).
- Feed the four log tabs: Warnings/Errors (filtered list), Full Log (raw),
  Diagnostics (parsed structure), Summary (counts + duration).

## 11. UI layout (mirrors the screenshot)

- **Build Panel card** — Repo dropdown · **Year combo box** · `Configuration: Debug.R{yy}` chip · `IsRepackable` toggle · `GenerateDocumentationFile` toggle (with enable/disable rule) · status line (`Success · N warnings · N errors · duration · last build`) · **Build Selected** button.
- **Command Preview card** — executable, one chip per argument, working dir, the native-arg note.
- **Log tabs** — Warnings/Errors · Full Log · Diagnostics · Summary.
- **Build/Deploy Status table** — one row per year: Release (`R{yy}`) · Configuration (`Debug.R{yy}`) · Source Changed · Last Build · Output Current · Deployed to AppData · Last Deployed · Build (quick action).

Styled with Nimbalyst CSS variables (`--nim-bg`, `--nim-bg-secondary`,
`--nim-border`, `--nim-text`, `--nim-primary`, …) for the dark, polished look.

## 12. Error handling

| Situation | Behavior |
| --- | --- |
| Config missing / unreadable | Empty state + "set config path" prompt |
| Config invalid JSON / schema | Error banner with the parse message |
| `host.exec` rejects (e.g. `dotnet` not found) | Inline error banner; row marked failed |
| Build fails | Row turns red with error count; full log in tab |
| Git absent | Change-detection columns show `—` |

## 13. Files

| File | Responsibility | Tested |
| --- | --- | --- |
| `src/rules.ts` | Toggles + year → configuration string + effective properties + arg list | Unit |
| `src/logParse.ts` | Build output → warnings/errors/summary | Unit |
| `src/git.ts` | Git SHA + dirty status (injected `exec`) | Unit (fake exec) |
| `src/buildRunner.ts` | Run build via `exec`, assemble result (injected `exec`) | Unit (fake exec) |
| `src/config.ts` | `.builds.json` types, load (via `host.exec`), validate | Unit |
| `src/storage.ts` | Per-`(repo,year)` state read/write | — |
| `src/components/BuildsPanel.tsx` | Top-level panel, state + wiring | Smoke (Playwright) |
| `src/components/BuildPanelCard.tsx` | Selectors, toggles, status, build button | — |
| `src/components/CommandPreviewCard.tsx` | Executable + arg chips + working dir | — |
| `src/components/LogTabs.tsx` | The four log tabs | — |
| `src/components/StatusTable.tsx` | Per-year status table | — |
| `src/components/BuildsSettings.tsx` | Set custom config-file path | — |
| `src/styles.css` | Theming via Nimbalyst CSS variables | — |
| `manifest.json` | `permissions.filesystem`, `contributions.panels`, settings panel | — |

## 14. Testing

- **Unit:** `rules.ts` (configuration derivation across 2020–2027; every branch of
  the IsRepackable / DeployAddin / GenerateDocumentationFile table; argument
  construction) and `logParse.ts` (warning/error counting, summary parse).
- **Integration:** `git.ts` / `buildRunner.ts` with a fake `exec` — no real
  `dotnet`/`git` invoked.
- **Smoke:** `extension_test_run` (Playwright) renders the panel against a mock
  config and asserts the cards/table appear and toggle rules apply.

## 15. Open items to verify at implementation (not blocking)

1. Exact `ExecOptions` / `ExecResult` shape — confirm `cwd`, a native `args[]`
   option, and whether stdout **streams** (live log) or returns **buffered** on
   completion. Design works with buffered output; streaming is an upgrade.
2. Exact `contributions.panels` manifest schema (id / title / icon / placement)
   and how the settings panel is registered.
3. How the panel reads a file at an arbitrary path — `host.exec` (`Get-Content`)
   is the assumed path; confirm whether an extension filesystem read is also
   available to panel code.

## 16. Out of scope (v1)

- Release configurations (Debug only).
- AppData folder inspection for deploy verification (status is trusted from the
  build result).
- Auto-discovery of configurations from the `.sln` (config file is authoritative).
- Independent DeployAddin toggle.
