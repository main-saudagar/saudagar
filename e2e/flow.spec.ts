import { expect, test } from '@playwright/test';
import { boot, snap } from './util';

test('manusia bermain dari lobi, memuat ulang, lalu melanjutkan', async ({ page }) => {
  const errors = await boot(page);
  await expect(page.locator('.post')).toHaveCount(3); await page.locator('[data-b=table]').click();
  await page.evaluate(() => window.__tempo.setSpeed(8));
  await page.locator('[data-seat="1"]').click();
  await page.locator('[data-k=human]').click();
  await page.locator('.seat-edit input').fill('Budi <b>');
  await page.locator('[data-y]').click();
  await expect(page.locator('[data-seat="1"]')).toContainText('Budi <b>');
  // Aturan: sakelar tersimpan di perangkat.
  await page.locator('[data-b=rules]').click();
  await expect(page.locator('[role=switch]')).toHaveCount(3);
  await page.locator('[data-rule=trade]').click();
  await expect(page.locator('[data-rule=trade]')).toHaveAttribute('aria-checked', 'false');
  await page.locator('.dialog [data-y]').click();
  await page.locator('[data-mode=cepat]').click();
  await page.locator('[data-start]').click();
  // Pemain manusia menekan apa pun yang ditawarkan sampai ronde 2.
  const main = page.locator('#ui [data-act=ok], #ui [data-act=buy]:not(:disabled), #ui [data-act=skip], #ui [data-act=no], #ui [data-act=autosell], #bar .act.main').first();
  await expect(async () => {
    await main.click({ timeout: 1500 }).catch(() => {});
    expect((await snap(page))?.round ?? 0).toBeGreaterThanOrEqual(2);
  }).toPass({ timeout: 200_000, intervals: [30] });
  // Tunggu giliran manusia agar state tidak bergerak.
  await page.waitForFunction(() => { const a = window.__app; return a.state && document.querySelector('#bar:not(.held) .act, #panel [data-act], .cardshow button'); }, null, { timeout: 40_000 });
  const before = await snap(page);
  await page.reload();
  await page.waitForFunction(() => !!window.__app, null, { timeout: 60_000 });
  await expect(page.locator('[data-b=table]')).toContainText('Tersimpan: ronde'); await page.locator('[data-b=table]').click();
  await page.locator('[data-b=rules]').click();
  await expect(page.locator('[data-rule=trade]')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('[data-rule=fullGroup]')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('[data-rule=lapFirst]')).toHaveAttribute('aria-checked', 'true');
  await page.locator('.dialog [data-y]').click();
  // Potret di saat yang sama dengan ketukan: giliran komputer langsung berjalan setelah permainan dilanjutkan.
  const [ronde, resumed] = await page.evaluate(() => { document.querySelector<HTMLElement>('[data-resume]')!.click(); const s = window.__app.state!; return [s.round, { round: s.round, phase: s.phase.type, cash: s.players.map((p) => p.cash), pos: s.players.map((p) => p.pos), rng: s.rng }] as const; });
  expect(ronde).toBeGreaterThanOrEqual(2);
  expect(resumed).toEqual(before);
  expect(errors).toEqual([]);
});

test('simpanan aturan lama diabaikan tanpa error', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('saudagar.save.v1', JSON.stringify({ version: 1, round: 5, phase: { type: 'auction' }, players: [], bank: {} }));
    // Pilihan aturan lama tidak terbawa; kursi dan mode tetap.
    localStorage.setItem('saudagar.setup.v1', JSON.stringify({ mode: 'cepat', rules: { fullGroup: true, lapFirst: false, trade: false }, seats: [0, 1].map((c) => ({ character: c, name: `P${c}`, kind: 'human' })) }));
  });
  const errors = await boot(page);
  await page.locator('[data-b=table]').click();
  await expect(page.locator('[data-seat]')).toHaveCount(2);
  await page.locator('[data-b=ways]').click(); await expect(page.locator('.post')).toHaveCount(3); await page.locator('[data-b=table]').click();
  await expect(page.locator('[data-resume]')).toHaveCount(0);
  await page.locator('[data-start]').click();
  await expect(page.locator('#bar .act.main')).toBeVisible();
  expect(await page.evaluate(() => window.__app.state!.rules)).toEqual({ fullGroup: false, lapFirst: true, trade: true });
  expect(await page.evaluate(() => localStorage.getItem('saudagar.save.v1'))).toBeNull();
  expect(errors).toEqual([]);
});
