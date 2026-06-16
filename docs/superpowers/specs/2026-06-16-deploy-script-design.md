# Deploy Script — Design Spec

**Date:** 2026-06-16
**Extension:** `com.developer.build-my-nimbalyst-extension`
**Status:** Approved

## 1. Summary

Add a `npm run deploy` script and README instructions so the built extension can
be installed into Nimbalyst on another machine via a plain `git clone` + `npm install`
+ `npm run deploy` workflow — no MCP tools, no symlink/junction logic needed.

## 2. Key insight

Nimbalyst loads extensions by scanning `%APPDATA%\@nimbalyst\electron\extensions\`
(Windows) and the OS equivalents. On this dev machine the MCP `extension_install`
tool created a directory **junction** pointing at the project root. On a target
machine we skip the junction entirely: clone the repo _directly into_ the extensions
folder so it is already in the right place. `npm run deploy` then just rebuilds.

## 3. Decisions (locked)

| Decision | Choice |
|---|---|
| Symlink / junction | None needed — clone target IS the extensions folder |
| Deploy script complexity | Alias for `vite build` only |
| Cross-platform | Yes — `vite build` works on Windows / macOS / Linux |
| Restart required? | Yes — user restarts Nimbalyst after every `npm run deploy` to pick up rebuilt output |
| Documentation location | `README.md` — new "Deploy to another machine" section |

## 4. Changes

### `package.json`

Add one script:

```json
"deploy": "vite build"
```

### `README.md`

New section with OS-specific clone commands and update workflow.

**First-time setup (Windows):**
```
git clone <repo-url> "%APPDATA%\@nimbalyst\electron\extensions\build-my-nimbalyst-extension"
cd "%APPDATA%\@nimbalyst\electron\extensions\build-my-nimbalyst-extension"
npm install
npm run deploy
```
Then restart Nimbalyst.

**First-time setup (macOS):**
```
git clone <repo-url> "$HOME/Library/Application Support/@nimbalyst/electron/extensions/build-my-nimbalyst-extension"
cd "$HOME/Library/Application Support/@nimbalyst/electron/extensions/build-my-nimbalyst-extension"
npm install
npm run deploy
```

**First-time setup (Linux):**
```
git clone <repo-url> "$HOME/.config/@nimbalyst/electron/extensions/build-my-nimbalyst-extension"
cd "$HOME/.config/@nimbalyst/electron/extensions/build-my-nimbalyst-extension"
npm install
npm run deploy
```

**Updating:**
```
git pull
npm run deploy
```

## 5. Prerequisites on the target machine

- Node.js 18+
- Git
- Nimbalyst installed with **Extension Dev Tools enabled** (Settings > Advanced)

## 6. Out of scope

- Automatic Nimbalyst restart
- Cross-machine config file (`.builds.json`) setup — user handles that separately
- CI/CD pipeline
