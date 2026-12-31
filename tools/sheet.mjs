// node tools/sheet.mjs keluaran.png a.png b.png … → lembar kontak 2 kolom
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const [out, ...files] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 1840, height: 400 } });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:6px;background:#000">${files.map((f) => `<img style="width:100%" src="data:image/png;base64,${readFileSync(f).toString('base64')}">`).join('')}`);
await p.waitForTimeout(200); await p.screenshot({ path: out, fullPage: true }); await b.close();
