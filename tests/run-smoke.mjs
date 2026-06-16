// In-app smoke check using a SINGLE persistent CDP connection (no reconnect
// churn), polling for the Builds gutter button across window reloads.
// Run: node tests/run-smoke.mjs
import { chromium } from 'playwright';

const CDP = 'http://127.0.0.1:9222';
const EXT = 'com.developer.build-my-nimbalyst-extension';
const GUTTER = `button[data-panel="${EXT}.build-status"]`;
const CONTAINER = `[data-extension-id="${EXT}"][data-panel="build-status"]`;
const ROOT = '[data-testid="builds-panel"]';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.connectOverCDP(CDP);
let ok = false, heading = false, cfg = false;
try {
  let target = null;
  const deadline = Date.now() + 45_000;
  let polls = 0;
  while (Date.now() < deadline && !target) {
    polls++;
    const pages = browser.contexts().flatMap((c) => c.pages());
    for (const p of pages) {
      try {
        if ((await p.locator(GUTTER).count()) > 0) { target = p; break; }
      } catch { /* page navigating */ }
    }
    if (!target) await sleep(2000);
  }
  console.log(`gutter found after ${polls} poll(s): ${!!target}`);
  if (!target) throw new Error('Builds gutter button never appeared within 45s');

  await target.bringToFront().catch(() => {});
  await target.locator(GUTTER).first().click({ timeout: 8000 });
  const panel = target.locator(CONTAINER);
  await panel.locator(ROOT).waitFor({ state: 'visible', timeout: 10_000 });
  heading = await panel.getByRole('heading', { name: 'Builds' }).isVisible().catch(() => false);
  cfg = await panel.getByRole('button', { name: /Config/ }).isVisible().catch(() => false);
  await panel.locator(ROOT).screenshot({ path: 'test-results/builds-panel.png' });
  ok = heading && cfg;
} finally {
  await browser.close();
}
console.log('RESULT=' + JSON.stringify({ ok, heading, cfg }));
console.log('SMOKE_PASS=' + ok);
process.exit(ok ? 0 : 1);
