import { expect, test } from '@playwright/test';
import { boot } from './util';

test('delapan kursi komputer bermain sampai pemenang', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 360 });
  const errors = await boot(page);
  await page.evaluate(() => {
    window.__tempo.setSpeed(60);
    const app = window.__app as unknown as { setup: { seats: unknown[]; mode: string }; start(seed: number): void };
    app.setup = { ...app.setup, mode: 'cepat', seats: Array.from({ length: 8 }, (_, i) => ({ name: `Pemain ${i + 1}`, character: i, kind: 'ai' })) };
    app.start(42);
  });
  await expect(page.locator('.winner')).toBeVisible({ timeout: 300_000 });
  await expect(page.locator('.winner li')).toHaveCount(8);
  expect(errors).toEqual([]);
});
