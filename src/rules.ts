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

export function isRepackableToggleEnabled(year: number): boolean {
  return year !== 2027;
}

export function buildOptionsForYear(year: number, opts: BuildOptions): BuildOptions {
  if (!isRepackableToggleEnabled(year)) {
    return { ...opts, isRepackable: false };
  }
  return opts;
}

export function effectivePropertiesForYear(year: number, opts: BuildOptions): EffectiveProperties {
  const props = effectiveProperties(buildOptionsForYear(year, opts));
  if (year === 2027) {
    return { ...props, deployAddin: true };
  }
  return props;
}

export function isGenerateDocToggleEnabled(opts: BuildOptions): boolean {
  return !opts.isRepackable;
}

export function quoteArg(arg: string): string {
  return /\s/.test(arg) ? `"${arg}"` : arg;
}

export function buildCommand(repo: RepoConfig, year: number, opts: BuildOptions): BuildCommand {
  const configuration = deriveConfiguration(year);
  const props = effectivePropertiesForYear(year, opts);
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
