import { test, expect, extensionPanel } from '@nimbalyst/extension-sdk/testing';

const EXT = 'com.developer.build-my-nimbalyst-extension';
const GUTTER = `button[data-panel="${EXT}.build-status"]`;

test.describe('Build status panel', () => {
  test('opens from the gutter and renders', async ({ page }) => {
    // Reload so the window picks up the (globally) installed extension's gutter
    // contribution, then wait for the asynchronously-mounted gutter button.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator(GUTTER).first().waitFor({ state: 'visible', timeout: 30_000 });
    await page.locator(GUTTER).first().click();

    const panel = extensionPanel(page, EXT, 'build-status');
    await expect(panel.locator('[data-testid="builds-panel"]')).toBeVisible({ timeout: 10_000 });
    await expect(panel.getByRole('heading', { name: 'Builds' })).toBeVisible();
    await expect(panel.getByRole('button', { name: /Config/ })).toBeVisible();

    await panel.locator('[data-testid="builds-panel"]').screenshot({
      path: 'test-results/builds-panel.png',
    });
  });
});
