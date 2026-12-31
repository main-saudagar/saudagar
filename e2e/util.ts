import type { Page } from '@playwright/test';
import type { App } from '../src/app';
declare global { interface Window { __app: App; __tempo: { speed: number; setSpeed(v: number): void } } }
export async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => !!window.__app, null, { timeout: 60_000 });
  return errors;
}
export const snap = (page: Page) => page.evaluate(() => { const s = window.__app.state; return s && { round: s.round, phase: s.phase.type, cash: s.players.map((p) => p.cash), pos: s.players.map((p) => p.pos), rng: s.rng }; });
