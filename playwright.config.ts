import { defineConfig } from '@playwright/test';

// The @nimbalyst/extension-sdk/testing fixtures override `page` to attach to the
// already-running Nimbalyst instance over CDP (port 9222). No browser launch /
// `playwright install` is needed — we connect to the live Electron app.
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: 'list',
  fullyParallel: false,
  workers: 1,
});
