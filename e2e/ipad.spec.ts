import { expect, test } from '@playwright/test';
import { boot } from './util';

/** Hanya untuk proyek iPad: sentuhan, dua arah layar, dan pemasangan ke Layar Utama. */
test('iPad: ketuk petak di papan untuk memilih tujuan dari Parkir Bebas', async ({ page }) => {
  const errors = await boot(page);
  await page.locator('[data-b=table]').tap();
  await expect(page.locator('[data-b=ipad]')).toContainText('Pasang di iPad');
  await page.locator('[data-b=ipad]').tap();
  await expect(page.locator('.dialog')).toContainText('Tambah ke Layar Utama');
  await page.locator('.dialog [data-y]').tap();
  expect(await page.evaluate(async () => { const href = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href; const m = await (await fetch(href)).json() as { display: string; icons: { src: string }[] }; const ok = await Promise.all(m.icons.map(async (i) => (await fetch(new URL(i.src, href))).ok)); return [m.display, ...ok]; })).toEqual(['fullscreen', true, true]);
  await page.evaluate(() => {
    const app = window.__app as unknown as { start(seed: number): void; state: { phase: object; pendingOffer: object; players: { pos: number; lapped: boolean; kind: string }[]; order: number[]; turnIdx: number }; play(s: object): Promise<void> };
    app.start(11);
    const s = structuredClone(app.state);
    const p = s.players.findIndex((x) => x.kind === 'human'); s.turnIdx = s.order.indexOf(p); Object.assign(s.players[p]!, { pos: 20, lapped: true });
    s.phase = { type: 'travel', tile: 20 }; s.pendingOffer = { type: 'travel', tile: 20 };
    void app.play(s);
  });
  await expect(page.locator('.travel')).toBeVisible();
  // Seluruh tombol panel berada di dalam layar.
  const size = page.viewportSize()!;
  for (const b of await page.locator('.travel button').all()) { const r = (await b.boundingBox())!; expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= size.width && r.y + r.height <= size.height && Math.min(r.width, r.height) >= 43).toBe(true); }
  await expect(async () => {
    const at = await page.evaluate(() => { const w = window.__app.world; return w.screen(w.tileTop(29)); });
    await page.touchscreen.tap(at.x, at.y);
    await expect(page.locator('[data-act=travel]')).toHaveText('Ke Tokyo', { timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await page.locator('[data-act=travel]').tap();
  await expect(page.locator('.card.buy h2')).toHaveText('Tokyo', { timeout: 40_000 });
  expect(errors).toEqual([]);
});

test('iPad: suara dinyalakan saat jari diangkat, bukan saat menyentuh', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __born: string[]; AudioContext: new () => object }; const Real = w.AudioContext; w.__born = [];
    w.AudioContext = function () { w.__born.push(window.event?.type ?? '-'); return new Real(); } as unknown as new () => object;
  });
  await boot(page);
  await page.locator('[data-b=sound]').tap();
  const born = await page.evaluate(() => (window as unknown as { __born: string[] }).__born);
  expect(['pointerup', 'touchend', 'click']).toContain(born[0]);
});
