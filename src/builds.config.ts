import type { BuildsConfig } from './types';

// Edit this file to configure your repos, then rebuild + reinstall the extension.
// workingDir must be the absolute path to the repo root on this machine.
const config: BuildsConfig = {
  repos: [
    {
      id: 'solution',
      label: 'AccoRevit Addin Solution',
      workingDir: 'C:\\Users\\icep9\\source\\repos\\AgenticOS\\AccoRevit.Addin.Solution',
      solution: 'AccoRevit.Addin.Solution.sln',
      executable: 'dotnet',
      git: true,
      baseArgs: ['/v:minimal', '/nologo'],
      years: [2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027],
    },
  ],
  defaults: { isRepackable: true, generateDocumentationFile: false },
};

export default config;
