# Build My Nimbalyst Extension

This is a neutral Nimbalyst extension starter scaffold.

## What To Do Next

1. Describe the extension you want to Claude in plain language.
2. Ask Claude to update `manifest.json`, add the right contributions and permissions, and create any editor, panel, or AI tool code you need.
3. Run `npm install` once dependencies are finalized.
4. Ask Claude to build and install the extension in Nimbalyst.

## Current Defaults

- Extension ID: `com.developer.build-my-nimbalyst-extension`
- File patterns placeholder: `*.example`
- No custom editors, AI tools, panels, or permissions are declared yet

## Build Status Panel

The **Builds** panel runs MSBuild/dotnet builds for one or more solutions across multiple Revit add-in target years and reports status, warnings, errors, and git change detection per `(repo, year)`.

### Configure

1. Copy the bundled sample config `.builds.sample.json` to a real path (anywhere on disk, e.g. `C:\dev\.builds.json`).
2. Edit the copy:
  - **`workingDir`** -- absolute path to the solution's working directory (use `\\` for Windows path separators in JSON).
  - **`solution`** -- the `.sln` file name to build.
  - **`years`** -- the list of Revit target years to expose. The Debug configuration is derived per year as `Debug.R{yy}` (e.g. `Debug.R24` for 2024) combined with the selected year.
3. Open the **Builds** panel.
4. Click **⚙ Config**.
5. Paste the absolute path to your config file.
6. Click **Save & Load**.

### Toggle rules

- **IsRepackable → DeployAddin**: when **IsRepackable** is on, **DeployAddin** is enabled.
- **GenerateDocumentationFile**: when **IsRepackable** is `true`, this toggle is disabled and forced to `false`. It is editable only when **IsRepackable** is `false`.

### Deployment

The build's own MSBuild target performs the AppData deploy -- the panel does not copy files itself.

