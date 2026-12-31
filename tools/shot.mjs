// node tools/shot.mjs <skenario> [WxH]  → shots/<skenario>-<W>.png
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [name, size = '1366x1024'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
mkdirSync('shots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 400)); });
page.on('pageerror', (e) => console.log('pageerror', e.message, e.stack?.slice(0, 400)));
await page.goto(process.env.URL ?? 'http://localhost:4173/');
await page.waitForFunction(() => window.__app, null, { timeout: 40000 });
await page.waitForTimeout(500);
const snap = (n = name) => page.screenshot({ path: `shots/${n}-${width}.png` });
const human = [0, 1, 2, 3].map((c, i) => ({ character: c, name: ['Ratna', 'Togar', 'Sekar', 'Wayan'][i], kind: 'human' }));
/** Mulai dari state yang sudah diatur; `edit` menerima state fase preRoll. */
const begin = (edit, seats = human) => page.evaluate(([src, seats]) => {
  const app = window.__app; app.setup.seats = seats; app.start(11);
  const s = structuredClone(app.state); s.phase = { type: 'preRoll' };
  const rig = (...d) => { for (let seed = 1; seed < 3e6; seed++) { let r = seed; if (d.every((v) => { r = (r + 0x6d2b79f5) | 0; let t = Math.imul(r ^ (r >>> 15), 1 | r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return 1 + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * 6) === v; })) { s.rng = seed; return; } } };
  new Function('s', 'rig', src)(s, rig); void app.play(s);
}, [edit, seats]);
const click = (sel) => page.locator(sel).first().click();
const scenes = {
  lobby: async () => { await snap(); },
  board: async () => { await begin(''); await page.waitForTimeout(2200); await snap(); },
  mid: async () => { await begin(`const o={1:0,3:0,6:1,8:1,9:1,5:2,11:2,13:2,14:3,16:3,21:0,24:1,31:2,37:3,39:3}; for(const t in o) s.holdings[t].owner=o[t]; const h={1:3,3:2,6:5,8:4,9:5,37:2,39:1}; for(const t in h){s.holdings[t].houses=h[t]} s.players.forEach((p,i)=>p.pos=[6,8,24,33][i]); s.round=9;`); await page.waitForTimeout(2200); await snap(); },
  buy: async () => {
    await begin('rig(3,5); s.players.forEach((p) => { p.lapped = true; });'); await page.waitForTimeout(1500);
    const b = await page.locator('[data-act=roll]').boundingBox(); await page.mouse.move(b.x + 60, b.y + 20); await page.mouse.down(); await page.waitForTimeout(500); await page.mouse.move(b.x + 100, b.y - 30, { steps: 3 }); await snap('shake'); await page.mouse.up();
    await page.locator('.sum').waitFor({ state: 'attached' }); await page.waitForTimeout(620); await snap('sum');
    await page.locator('[data-act=buy]').waitFor({ timeout: 20000 }).catch(async (e) => { await snap('stuck'); throw e; }); await page.waitForTimeout(500); await snap();
    await click('[data-act=buy]'); await page.waitForTimeout(750); await snap('bought'); await page.locator('[data-act=roll]').waitFor(); await page.waitForTimeout(400); await snap('after');
  },
};
Object.assign(scenes, (await import('./shot-extra.mjs').catch(() => ({ default: () => ({}) }))).default({ page, snap, begin, click, human }));
const failed = await scenes[name]().then(() => null, (e) => e);
if (failed) { await snap(`gagal-${name}`); await browser.close(); console.error(name, failed.message); process.exit(1); }
console.log('ms/frame', await page.evaluate(() => window.__app.world.stats.ms.toFixed(1)), await page.evaluate(() => JSON.stringify(window.__app.world.renderer.info.render)));
await browser.close();
