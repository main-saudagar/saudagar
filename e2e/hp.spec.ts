import { expect, test } from '@playwright/test';
import { boot } from './util';

/** HP: papan tetap besar, dan semua tombol keputusan berada di dalam layar. */
for (const size of [{ width: 844, height: 340 }, { width: 667, height: 331 }, { width: 390, height: 664 }]) {
  test(`HP ${size.width}x${size.height}: papan besar dan tombol tidak terpotong`, async ({ page }) => {
    await page.setViewportSize(size);
    const errors = await boot(page);
    const play = (phase: object, jail: boolean) => page.evaluate(([phase, jail]) => {
      const app = window.__app as unknown as { setup: { seats: object[] }; start(seed: number): void; state: { phase: object; turnIdx: number; order: number[]; holdings: Record<number, { owner: number }>; players: object[] }; play(s: object): Promise<void> };
      app.setup.seats = [0, 1, 2, 3].map((c) => ({ character: c, name: `Pemain ${c}`, kind: 'human' })); app.start(11);
      const s = structuredClone(app.state); const p = s.order[s.turnIdx]!; s.phase = phase as object; s.holdings[1]!.owner = p; s.holdings[6]!.owner = (p + 1) % 4;
      Object.assign(s.players[p]!, jail ? { pos: 10, inJail: true, jailTurns: 1, jailCards: ['dana'] } : { pos: 9, lapped: true });
      void app.play(s);
    }, [phase, jail] as const);
    const inside = async (sel: string) => {
      await expect(page.locator(sel).first()).toBeVisible({ timeout: 20_000 }); await page.waitForTimeout(600);
      for (const b of await page.locator(sel).all()) { const r = (await b.boundingBox())!; expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= size.width + 1 && r.y + r.height <= size.height + 1, `${await b.textContent()} ${JSON.stringify(r)}`).toBe(true); }
    };
    await play({ type: 'preRoll' }, true); await inside('#bar .act');
    // Papan giliran tidak menutupi tombol.
    const turn = (await page.locator('#turn').boundingBox())!;
    for (const b of await page.locator('#bar .act').all()) { const r = (await b.boundingBox())!; expect(r.y >= turn.y + turn.height || r.y + r.height <= turn.y).toBe(true); }
    const height = await page.evaluate(() => { const w = window.__app.world; return w.screen(w.tileTop(0)).y - w.screen(w.tileTop(20)).y; });
    expect(height / size.height).toBeGreaterThan(size.width > size.height ? 0.7 : 0.3);
    await play({ type: 'buy', tile: 9 }, false); await inside('#panel button');
    expect(errors).toEqual([]);
  });
}
