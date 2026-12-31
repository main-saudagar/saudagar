import { expect, test, type Page } from '@playwright/test';
import { boot } from './util';

type Net = { __app: { state: { round: number; players: { cash: number; pos: number }[]; phase: { type: string } } | null } };
/** Tekan apa pun yang ditawarkan di perangkat ini. */
const autopilot = (page: Page) => page.evaluate(() => {
  (window as unknown as { __tempo: { setSpeed(v: number): void } }).__tempo.setSpeed(30);
  setInterval(() => {
    const b = document.querySelector<HTMLElement>('#ui [data-act=ok], #ui [data-act=buy]:not(:disabled), #ui [data-act=buildhere], #ui [data-act=skip], #ui [data-act=no], #ui [data-act=autosell], #bar .act.main'); if (!b) return;
    if (b.dataset.act === 'roll') b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); else b.click();
  }, 60);
});
const view = (page: Page) => page.evaluate(() => { const s = (window as unknown as Net).__app.state; return s && { round: s.round, cash: s.players.map((p) => p.cash), pos: s.players.map((p) => p.pos) }; });

test('dua perangkat bermain lewat internet, tamu memuat ulang, lalu komputer menggantikannya', async ({ browser }) => {
  const [a, b] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  const errors = [...await Promise.all([boot(a), boot(b)])];
  await a.locator('[data-b=remote]').click(); await a.locator('[data-name]').fill('Ani'); await a.locator('[data-create]').click();
  const code = (await a.locator('.code').textContent({ timeout: 30_000 }))!.replace(' ', '');
  const join = async () => { await b.goto(`/?room=${code}`); await expect(b.locator('[data-code]')).toHaveValue(code, { timeout: 60_000 }); await b.locator('[data-name]').fill('Budi <b>'); await b.locator('[data-join]').click(); };
  await join();
  await expect(a.locator('.crew li')).toHaveCount(2, { timeout: 20_000 }); await expect(a.locator('.crew')).toContainText('Budi <b>');
  await a.locator('[data-m=cepat]').click(); await expect(b.locator('[data-say]')).toContainText('Cepat');
  await a.locator('[data-y]').click();
  await expect(b.locator('#hud .player')).toHaveCount(2, { timeout: 20_000 });
  await autopilot(a); await autopilot(b);
  await expect(async () => { expect((await view(b))!.round).toBeGreaterThanOrEqual(3); }).toPass({ timeout: 120_000 });
  // Tamu memuat ulang halamannya dan kembali ke kursi yang sama.
  await join(); await expect(b.locator('#hud .player')).toHaveCount(2, { timeout: 20_000 }); await autopilot(b);
  const round = (await view(b))!.round; expect(round).toBeGreaterThanOrEqual(3);
  await expect(async () => { expect((await view(b))!.round).toBeGreaterThan(round); }).toPass({ timeout: 60_000 });
  // Keadaan kedua perangkat sama begitu keduanya diam di langkah yang sama.
  await expect(async () => { const [x, y] = await Promise.all([view(a), view(b)]); expect(y).toEqual(x); }).toPass({ timeout: 30_000, intervals: [50] });
  await b.close();
  await a.locator('[data-act=takeover]').click({ timeout: 60_000 });
  const now = (await view(a))!.round;
  await expect(async () => { expect(await a.evaluate((n) => { const s = (window as unknown as Net).__app.state!; return s.round > n || s.phase.type === 'gameOver'; }, now)).toBe(true); }).toPass({ timeout: 60_000 });
  expect(errors.flat()).toEqual([]);
});
