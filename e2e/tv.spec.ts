import { expect, test, type Page } from '@playwright/test';
import { boot } from './util';

type Snap = { round: number; turnIdx: number; phase: { type: string }; players: { cash: number; pos: number }[] };
type Phone = { __phone: { state: Snap | null } };
const phone = (page: Page) => page.evaluate(() => { const s = (window as unknown as Phone).__phone.state; return s && { round: s.round, turn: s.turnIdx, cash: s.players.map((p) => p.cash), pos: s.players.map((p) => p.pos) }; });
const tvView = (page: Page) => page.evaluate(() => { const s = window.__app.state; return s && { round: s.round, turn: s.turnIdx, cash: s.players.map((p) => p.cash), pos: s.players.map((p) => p.pos) }; });
const autopilot = (page: Page) => page.evaluate(() => {
  setInterval(() => {
    const b = document.querySelector<HTMLElement>('#ui [data-act=ok], #ui [data-act=buy]:not(:disabled), #ui [data-act=buildhere], #ui [data-act=skip], #ui [data-act=no], #ui [data-act=autosell], #bar .act.main'); if (!b) return;
    if (b.dataset.act === 'roll') b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); else b.click();
  }, 120);
});

test('TV hanya menonton, dua HP bermain: kocok, lempar, muat ulang, lalu HP yang hilang digantikan komputer', async ({ browser }) => {
  const tv = await (await browser.newContext()).newPage(); const errors = await boot(tv);
  const hp = async () => { const p = await (await browser.newContext({ viewport: { width: 844, height: 340 }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', (e) => errors.push(e.message)); return p; };
  const [a, b] = [await hp(), await hp()];
  await tv.locator('[data-b=tv]').click(); await tv.locator('[data-open]').click();
  const code = (await tv.locator('.tvwait .code').textContent({ timeout: 30_000 }))!.replace(' ', '');
  for (const [p, name] of [[a, 'Ani'], [b, 'Budi']] as const) { await p.goto(`/?hp=${code}`); await p.locator('[data-name]').fill(name); await p.locator('[data-join]').click(); await expect(p.locator('#page .crew')).toContainText(name, { timeout: 20_000 }); }
  // Halaman HP tidak memuat mesin 3D.
  expect(await a.evaluate(() => performance.getEntriesByType('resource').some((r) => /table|rapier|\.glb/.test(r.name)))).toBe(false);
  // Yang memulai adalah iPad, bukan HP.
  await expect(a.locator('[data-start]')).toHaveCount(0); await tv.locator('.tvwait [data-start]').click(); await expect(a.locator('#me .id')).toBeVisible({ timeout: 20_000 });

  // Lewati penentuan urutan, lalu mulai dari giliran Ani.
  await tv.evaluate(() => {
    const app = window.__app as unknown as { state: Snap & { order: number[] }; net: { room: { start(s: unknown): void } }; play(s: unknown, r: unknown): void };
    const s = structuredClone(app.state); s.order = [0, 1]; s.turnIdx = 0; s.phase = { type: 'preRoll' }; app.net.room.start(s); app.play(s, app.net.room);
  });
  const dice = a.locator('#bar [data-act=roll]'); await expect(dice).toBeVisible({ timeout: 20_000 }); await expect(tv.locator('#turn')).toContainText('Giliran Ani'); await expect(b.locator('#pane')).toContainText('Giliran Ani');
  await expect(tv.locator('#bar button, #panel button')).toHaveCount(0);
  // Menunggu tidak menggambar 3D sama sekali.
  await tv.waitForTimeout(4000); const drawn = () => tv.evaluate(() => window.__app.world.stats.drawn); const n = await drawn(); await tv.waitForTimeout(2000); expect(await drawn()).toBe(n);

  // Tahan tombol di HP: nampan di TV terangkat. Lepas: dadu jatuh di TV, dan HP baru diberi tahu sesudahnya.
  const held = () => tv.evaluate(() => window.__app.world.tray.held); const before = await phone(a);
  await a.waitForTimeout(500); const box = (await dice.boundingBox())!; await a.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await a.mouse.down();
  await expect.poll(held, { timeout: 10_000 }).toBe(true); await expect(a.locator('.shake')).toBeVisible();
  // Kiriman ulang karena sinyal lemah tidak memutus kocokan yang sedang berjalan.
  await tv.evaluate(() => (window.__app as unknown as { net: { room: { resync(seat: number): void } } }).net.room.resync(0)); await a.waitForTimeout(1500); await expect(a.locator('.shake')).toBeVisible(); await a.mouse.up();
  await expect.poll(async () => JSON.stringify(await tvView(tv)) !== JSON.stringify(before), { timeout: 20_000 }).toBe(true);
  expect(await phone(a)).toEqual(before);
  await expect.poll(async () => JSON.stringify(await phone(a)) !== JSON.stringify(before), { timeout: 60_000 }).toBe(true);

  await tv.evaluate(() => window.__tempo.setSpeed(30)); await autopilot(a); await autopilot(b);
  await expect.poll(async () => (await phone(b))!.round, { timeout: 90_000 }).toBeGreaterThanOrEqual(3);
  // HP yang memuat ulang langsung kembali ke kursinya tanpa mengisi apa pun.
  await b.reload(); await expect(b.locator('#me .id')).toContainText('Budi', { timeout: 30_000 }); await autopilot(b);
  const round = (await phone(b))!.round; await expect.poll(async () => (await phone(b))!.round, { timeout: 60_000 }).toBeGreaterThan(round);
  await b.close(); await a.getByRole('button', { name: 'Biarkan komputer main' }).click({ timeout: 90_000 });
  const now = (await phone(a))!.round; await expect.poll(async () => (await phone(a))!.round, { timeout: 60_000 }).toBeGreaterThan(now);
  expect(errors).toEqual([]);
});

test('TV yang tertutup melanjutkan permainan, dan HP menyambung sendiri', async ({ browser }) => {
  const tv = await (await browser.newContext()).newPage(); const errors = await boot(tv);
  await tv.locator('[data-b=tv]').click(); await tv.locator('[data-open]').click();
  const code = (await tv.locator('.tvwait .code').textContent({ timeout: 30_000 }))!.replace(' ', '');
  const a = await (await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true })).newPage(); a.on('pageerror', (e) => errors.push(e.message));
  await a.goto(`/?hp=${code}`); await a.locator('[data-name]').fill('Ani'); await a.locator('[data-join]').click(); await expect(a.locator('#page .crew')).toContainText('Ani', { timeout: 20_000 });
  await expect(tv.locator('.tvwait [data-start]')).toBeDisabled(); await a.locator('[data-ai]').click(); await tv.locator('.tvwait [data-start]').click(); await expect(a.locator('#me .id')).toBeVisible({ timeout: 20_000 });
  // HP tegak tetap menampilkan permainan mendatar.
  const me = (await a.locator('#me').boundingBox())!; expect(me.width).toBeGreaterThan(me.height);
  await tv.evaluate(() => window.__tempo.setSpeed(30)); await autopilot(a); await expect.poll(async () => (await phone(a))!.round, { timeout: 60_000 }).toBeGreaterThanOrEqual(2);
  await tv.reload(); await tv.waitForFunction(() => !!window.__app, null, { timeout: 60_000 }); await tv.locator('[data-b=tv]').click(); await tv.locator('[data-resume]').click();
  await expect(tv.locator('#hud .player')).toHaveCount(2, { timeout: 30_000 }); await tv.evaluate(() => window.__tempo.setSpeed(30));
  const round = (await tvView(tv))!.round; expect(round).toBeGreaterThanOrEqual(2); await expect.poll(async () => (await phone(a))!.round, { timeout: 90_000 }).toBeGreaterThan(round);
  // Setelah ada pemenang, Main lagi juga ditekan di iPad.
  await tv.evaluate(() => { const app = window.__app as unknown as { state: Snap; net: { room: { step(s: unknown, e: unknown[]): void } }; play(s: unknown, r: unknown): void }; const s = structuredClone(app.state); s.phase = { type: 'gameOver', winner: 0, ranking: [0, 1] } as never; app.net.room.step(s, []); app.play(s, app.net.room); });
  await expect(a.locator('#pane')).toContainText('tekan Main lagi di iPad', { timeout: 20_000 }); await expect(a.getByRole('button', { name: 'Main lagi' })).toHaveCount(0);
  await tv.locator('.winner [data-a]').click(); await expect.poll(async () => (await phone(a))!.round, { timeout: 30_000 }).toBe(1);
  expect(errors).toEqual([]);
});
