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
