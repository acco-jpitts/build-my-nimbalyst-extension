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
