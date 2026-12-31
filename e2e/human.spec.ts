import { expect, test } from '@playwright/test';
import { boot } from './util';

/** Semua kursi manusia, dimainkan hanya lewat tombol yang tampil, sampai layar pemenang. Seed dipilih agar semua panel wajib muncul, termasuk uang kurang. */
for (const [name, seed, rules, must] of [
  ['wilayah lengkap, boleh membeli sejak awal', 611, { fullGroup: true, lapFirst: false, trade: true }, ['buy', 'skip', 'offer', 'yes', 'no', 'BUILD', 'SELL', 'autosell', 'ok', 'payjail']],
  ['aturan awal tanpa tukar', 5, { fullGroup: false, lapFirst: true, trade: false }, ['buy', 'skip', 'buildhere', 'travel', 'ok', 'payjail']],
] as const) {
  test(`satu permainan penuh lewat UI: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 360 });
    const errors = await boot(page);
    await page.evaluate(({ rules, seed }) => {
      window.__tempo.setSpeed(60);
      const used: Record<string, number> = {};
      const app = window.__app as unknown as { setup: object; state: { turnIdx: number; round: number; order: number[]; players: { cash: number }[] }; start(seed: number): void };
      app.setup = { mode: 'cepat', rules, seats: [0, 1, 2].map((c) => ({ name: `Pemain ${c + 1}`, character: c, kind: 'human' })) };
      const find = (q: string) => document.querySelector<HTMLButtonElement>(`#ui ${q}`);
      const press = (key: string, b: HTMLElement) => { used[key] = (used[key] ?? 0) + 1; b.click(); };
      let traded = '';
      const timer = setInterval(() => {
        if (find('.winner')) { clearInterval(timer); Object.assign(window, { __used: used }); return; }
        const turn = `${app.state.round}/${app.state.turnIdx}`;
        // Laci: bangun dulu, lalu satu tawaran tukar uang-untuk-properti per giliran.
        const build = find('#drawer [data-do=BUILD]');
        if (build) return press('BUILD', build);
        if (find('#drawer .sides')) {
          const want = find('[data-side=get] [data-tile]:not([aria-disabled]):not(.sel)');
          if (!find('[data-side=get] .sel') && want) return want.click();
          const offer = find('[data-act=offer]:not(:disabled)');
          if (offer) return press('offer', offer);
          // Tidak ada yang bisa diminta, atau uang tidak cukup untuk menawar: tutup laci.
          const { players, order, turnIdx } = app.state; const poor = players[order[turnIdx]!]!.cash < 1000;
          return find(!poor && find('[data-side=get] .sel') ? '[data-side=give] [data-m="1000"]' : '#drawer .x')!.click();
        }
        for (const key of ['ok', (used.offer ?? 0) % 5 === 4 ? 'no' : 'yes', used.buy === 2 && !used.skip ? 'skip' : 'buy', 'buildhere', 'travel']) {
          const b = find(`[data-act=${key}]:not(:disabled)`); if (b) return press(key, b);
        }
        const sell = find('.debt [data-do=SELL]');
        if (sell) return used.SELL ? press('autosell', find('[data-act=autosell]')!) : press('SELL', sell);
        const skip = find('[data-act=skip]'); if (skip) return press('skip', skip);
        const open = find('#bar [data-act=build]'); if (open) return press('build', open);
        const trade = find('#bar [data-act=trade]');
        if (trade && traded !== turn) { traded = turn; return press('trade', trade); }
        const pay = find('#bar [data-act=payjail]:not([aria-disabled])'); if (pay) return press('payjail', pay);
        const main = find('#bar:not(.held) .act.main');
        if (main) { used.roll = (used.roll ?? 0) + 1; if (main.dataset.act === 'roll') main.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); else main.click(); }
      }, 15);
      app.start(seed);
    }, { rules, seed });
    await expect(page.locator('.winner')).toBeVisible({ timeout: 300_000 });
    await page.waitForFunction(() => '__used' in window);
    const used = await page.evaluate(() => (window as unknown as { __used: Record<string, number> }).__used);
    console.log(name, JSON.stringify(used));
    expect(Object.keys(used)).toEqual(expect.arrayContaining([...must]));
    if (!rules.trade) expect(used.trade).toBeUndefined();
    if (!rules.fullGroup) expect(used.build).toBeUndefined();
    expect(errors).toEqual([]);
  });
}
