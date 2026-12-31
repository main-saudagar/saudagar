// npm run faces: potret wajah tokoh untuk halaman HP, diambil dari model 3D. Jalankan setelah `npm run build` bila model tokoh berubah.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4199, strictPort: true } });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage(); await page.goto('http://localhost:4199/'); await page.waitForFunction(() => window.__app, null, { timeout: 60000 });
  const all = await page.evaluate(() => Object.entries(window.__app.world.portraits).flatMap(([mood, list]) => list.map((cv, c) => [`${c}-${mood}`, cv.toDataURL('image/webp', 0.85)])));
  mkdirSync('public/assets/faces', { recursive: true });
  for (const [name, url] of all) writeFileSync(`public/assets/faces/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${all.length} wajah`);
} finally { await browser.close(); await server.close(); }
