// npm run papan: potret papan permainan untuk kartu di layar pembuka. Jalankan setelah `npm run build` bila rupa papan berubah.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4198, strictPort: true } });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 750 } }); await page.goto('http://localhost:4198/'); await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
  await page.evaluate(() => {
    const app = window.__app; app.setup.seats = [0, 1, 2, 3].map((c) => ({ character: c, name: `P${c}`, kind: 'human' })); app.start(11);
    const s = structuredClone(app.state); s.order = [0, 1, 2, 3]; s.turnIdx = 0; s.phase = { type: 'preRoll' };
    [[1, 0, 2], [3, 0, 1], [6, 1, 3], [8, 1, 2], [11, 2, 4], [13, 2, 2], [16, 3, 1], [19, 3, 3], [21, 0, 2], [24, 1, 1], [27, 2, 3], [29, 2, 1], [32, 3, 4], [37, 0, 3], [39, 1, 5]].forEach(([t, owner, houses]) => { if (s.holdings[t]) Object.assign(s.holdings[t], { owner, houses }); });
    [4, 14, 26, 35].forEach((pos, i) => { s.players[i].pos = pos; }); app.world.save([-0.97, 0.94]); app.play(s); app.world.wide = true;
  });
  await page.addStyleTag({ content: '#ui{display:none}' }); await page.waitForTimeout(3500);
  const png = (await page.screenshot({ type: 'png' })).toString('base64');
  const url = await page.evaluate(async (b64) => { const i = new Image(); i.src = `data:image/png;base64,${b64}`; await i.decode(); const c = document.createElement('canvas'); c.width = 720; c.height = 402; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 1200, 670, 0, 0, 720, 402); return c.toDataURL('image/webp', 0.82); }, png);
  const buf = Buffer.from(url.split(',')[1], 'base64'); writeFileSync('public/assets/papan.webp', buf); if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from(png, 'base64')); console.log(`papan.webp ${buf.length} byte`);
} finally { await browser.close(); await server.close(); }
