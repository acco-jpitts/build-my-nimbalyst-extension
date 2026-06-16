# Deploy Script Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `npm run deploy` and README instructions so anyone can install the extension on another machine with a `git clone` + `npm install` + `npm run deploy`.

**Architecture:** Clone the repo directly into Nimbalyst's extensions folder (so no symlink/junction is needed), then `npm run deploy` just rebuilds with Vite. README documents the OS-specific clone path and update workflow.

**Tech Stack:** Node.js/npm, Vite, Markdown

---

## Files

| File | Change |
|---|---|
| `package.json` | Add `"deploy": "vite build"` script |
| `README.md` | Add "Deploy to another machine" section |

---

### Task 1: Add `deploy` script to `package.json`

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Open `package.json` and add the deploy script**

The `scripts` block currently has `"build"` and `"test"`. Add `"deploy"` after `"build"`:

```json
{
  "name": "com-developer-build-my-nimbalyst-extension",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "vite build",
    "deploy": "vite build",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^18.2.0"
  },
  "devDependencies": {
    "@nimbalyst/extension-sdk": "^0.1.0",
    "@playwright/test": "^1.61.0",
    "@types/react": "^18.2.0",
    "playwright": "^1.61.0",
    "typescript": "^5.0.0",
    "vite": "^7.1.12",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Verify the script runs**

```
npm run deploy
```

Expected: Vite build completes with output like:
```
vite v7.x.x building for production...
✓ built in Xms
```

No errors.

- [ ] **Step 3: Commit**

```
git add package.json
git commit -m "feat: add npm run deploy script (alias for vite build)"
```

---

### Task 2: Document deploy workflow in `README.md`

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Append "Deploy to another machine" section to `README.md`**

Add the following section at the end of the file (after the existing `### Deployment` section):

```markdown
## Deploy to Another Machine

`npm run deploy` builds the extension in place. Since Nimbalyst loads extensions
from a specific folder, the trick is to **clone this repo directly into that folder** —
no symlink or junction needed.

### Prerequisites

- Node.js 18+
- Git
- Nimbalyst installed with **Extension Dev Tools enabled** (Settings > Advanced)

### First-time setup

**Windows** (run in a terminal):
```powershell
git clone <repo-url> "$env:APPDATA\@nimbalyst\electron\extensions\build-my-nimbalyst-extension"
cd "$env:APPDATA\@nimbalyst\electron\extensions\build-my-nimbalyst-extension"
npm install
npm run deploy
```

**macOS** (run in Terminal):
```bash
git clone <repo-url> "$HOME/Library/Application Support/@nimbalyst/electron/extensions/build-my-nimbalyst-extension"
cd "$HOME/Library/Application Support/@nimbalyst/electron/extensions/build-my-nimbalyst-extension"
npm install
npm run deploy
```

**Linux**:
```bash
git clone <repo-url> "$HOME/.config/@nimbalyst/electron/extensions/build-my-nimbalyst-extension"
cd "$HOME/.config/@nimbalyst/electron/extensions/build-my-nimbalyst-extension"
npm install
npm run deploy
```

Restart Nimbalyst after the first install. The **Builds** panel will appear in the sidebar.

Replace `<repo-url>` with the actual remote URL (e.g. from GitHub).

### Updating

Pull the latest changes and rebuild:

```
git pull
npm run deploy
```

Restart Nimbalyst to pick up the changes.

### Configure after install

See the [Configure](#configure) section above to set up your `.builds.json` config file.
```

- [ ] **Step 2: Verify the README renders correctly**

Open `README.md` in Nimbalyst and confirm:
- The new section appears after the existing content
- All three OS code blocks are present (Windows, macOS, Linux)
- The `<repo-url>` placeholder is visible and clearly marked for substitution

- [ ] **Step 3: Commit**

```
git add README.md
git commit -m "docs: add deploy-to-another-machine instructions to README"
```
