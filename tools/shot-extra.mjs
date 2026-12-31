/** Skenario tambahan untuk panel dan momen. */
const own = `const o={1:0,3:0,6:1,8:1,9:1,5:2,11:2,13:2,14:3,16:3,21:0,24:1,31:2,37:3,39:3}; for(const t in o) s.holdings[t].owner=o[t]; const h={1:3,3:2,6:5,8:4,9:5,37:4,39:5}; for(const t in h)s.holdings[t].houses=h[t]; s.round=9;`;
export default ({ page, snap, begin, click, human }) => {
  const tap = async () => { await page.locator('[data-act=roll]').waitFor({ timeout: 20000 }); await page.waitForTimeout(350); await click('[data-act=roll]'); };
  return {
    panels: async () => {
      await begin(own + 's.rules.fullGroup=true;'); await page.waitForTimeout(1500); await click('[data-act=aset]'); await page.waitForTimeout(500); await snap('aset');
      await click('[data-do=BUILD]'); await page.waitForTimeout(1300); await snap('build'); await page.locator('#drawer [data-tab=tukar]').waitFor(); await page.waitForTimeout(700);
      await click('[data-tab=tukar]'); await page.waitForTimeout(200); await click('[data-side=give] [data-tile="21"]'); await click('[data-side=get] [data-tile="24"]'); await click('[data-side=give] [data-m="1000"]'); await snap('tukar');
      await click('[data-act=offer]'); await page.locator('[data-act=yes]').waitFor(); await page.waitForTimeout(300); await snap('tawaran'); await click('[data-act=yes]');
    },
    card: async () => { await begin('rig(3,4); s.decks.kesempatan=[6,...s.decks.kesempatan.filter(c=>c!==6)];'); await tap(); await page.locator('[data-act=ok]').waitFor({ timeout: 20000 }); await page.waitForTimeout(1500); await snap(); },
    rent: async () => { await begin(own + 'rig(4,5); s.players[0].pos=30; s.players[0].cash=30000;'); await tap(); await page.locator('.ribbon').waitFor({ timeout: 20000 }); await page.waitForTimeout(350); await snap(); },
    debt: async () => { await begin(own + 'rig(4,5); s.players[0].pos=30; s.players[0].cash=18000;'); await tap(); await page.locator('.debt').waitFor({ timeout: 20000 }); await page.waitForTimeout(300); await snap(); },
    autosell: async () => { await begin(own + 'rig(4,5); s.players[0].pos=30; s.players[0].cash=18000;'); await tap(); await click('[data-act=autosell]'); await page.waitForTimeout(3500); await snap(); },
    jail: async () => { await begin(own + "s.players[0].pos=10; s.players[0].inJail=true; s.players[0].jailTurns=1; s.players[0].jailCards=['dana']; s.decks.dana=s.decks.dana.filter(c=>c!==6);"); await page.waitForTimeout(5000); await snap(); console.log(await page.evaluate(() => JSON.stringify([...document.querySelectorAll('#bar .act')].map((b) => [b.dataset.act, b.style.cssText, Math.round(b.getBoundingClientRect().bottom), innerHeight])))); },
    buildhere: async () => { await begin(own + 'rig(1,2); s.players[0].pos=0; s.holdings[3].houses=1;'); await tap(); await page.locator('[data-act=buildhere]').waitFor({ timeout: 20000 }); await page.waitForTimeout(500); await snap(); },
    /** Gagal kembar: tetap di balik jeruji, sementara Togar hanya mampir. */
    jailstay: async () => { await begin(own + "rig(1,2); s.players[0].pos=10; s.players[0].inJail=true; s.players[1].pos=10;"); await tap(); await page.locator('.notice').waitFor({ timeout: 20000 }); await page.waitForTimeout(600); await snap(); },
    hotel: async () => { await begin(own + 'rig(1,2); s.players[0].pos=0; s.holdings[3].houses=4;'); await tap(); await page.locator('[data-act=buildhere]').waitFor({ timeout: 20000 }); await page.waitForTimeout(500); await snap(); },
    bot: async () => { await begin(own + 's.turnIdx=1; rig(2,3);', human.map((h, i) => ({ ...h, kind: i === 1 ? 'ai' : 'human' }))); await page.waitForTimeout(500); await snap(); },
    sound: async () => { await click('[data-b=sound]'); await page.waitForTimeout(400); await snap(); },
    remote: async () => { await click('[data-b=remote]'); await page.waitForTimeout(400); await snap(); await click('[data-create]'); await page.locator('.code').waitFor({ timeout: 20000 }); await click('[data-ai]'); await page.waitForTimeout(700); await snap('room'); },
    audio: async () => {
      const out = await page.evaluate(async (list) => { const r = []; for (const [n, t] of list) { const b = await window.__render(t, n); const d = b.getChannelData(0); let peak = 0; let sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; } r.push(n + ': puncak ' + peak.toFixed(2) + ', rata-rata ' + (20 * Math.log10(Math.sqrt(sum / d.length))).toFixed(1) + ' dB'); } return r; }, [...(process.env.SONGS ?? 'main').split(',').filter(Boolean).map((x) => [x, 8]), ...(process.env.SFX ?? '').split(',').filter(Boolean).map((x) => [x, 3])]);
      console.log(out.join('\n'));
    },
    travel: async () => { await begin(own + 'rig(1,2); s.players[0].pos=17;'); await tap(); await page.locator('[data-act=travel]').waitFor({ timeout: 20000 }); await page.waitForTimeout(1500); await page.mouse.click(...(await page.evaluate(() => { const w = window.__app.world; const p = w.screen(w.tileTop(29)); return [p.x, p.y]; }))); await page.waitForTimeout(400); await snap(); await click('[data-act=travel]'); await page.waitForTimeout(700); await snap('walk'); },
    ipad: async () => { await click('[data-b=table]'); await click('[data-b=ipad]'); await page.locator('.qr').waitFor(); await page.waitForTimeout(400); await snap(); },
    wide: async () => { await begin(own); await page.waitForTimeout(1500); await click('[data-b=view]'); await page.waitForTimeout(1800); await snap(); },
    rules: async () => { await click('[data-b=table]'); await click('[data-b=rules]'); await page.waitForTimeout(400); await snap(); await click('.dialog [data-y]'); await click('[data-b=help]'); await page.waitForTimeout(400); await snap('help'); },
    bankrupt: async () => { await begin(own + 'rig(4,5); s.players[0].pos=30; s.players[0].cash=100;'); await tap(); await page.locator('.inset.red').waitFor({ timeout: 12000 }); await page.waitForTimeout(900); await snap(); },
    winner: async () => { await begin(own + 'rig(4,5); s.players[0].pos=30; s.players[0].cash=100; for(const i of [1,2]){s.players[i].bankrupt=true;s.players[i].outRank=i;s.players[i].cash=0;for(const t in s.holdings)if(s.holdings[t].owner===i)s.holdings[t]={owner:null,houses:0}}'); await tap(); await page.locator('.winner').waitFor({ timeout: 30000 }); await page.waitForTimeout(1800); await snap(); },
    eight: async () => { const n = ['Ratna', 'Togar', 'Sekar', 'Wayan', 'Mince', 'Ujang', 'Nyai Lela', 'Bimo']; await begin(own + 's.holdings[15].owner=6;s.holdings[25].owner=7;', n.map((name, character) => ({ name, character, kind: 'human' }))); await page.waitForTimeout(1600); await snap(); },
    lobby8: async () => { for (let i = 0; i < 4; i++) await click('[data-add]'); await page.waitForTimeout(300); await snap(); await click('[data-seat="2"]'); await page.waitForTimeout(400); await snap('seat'); },
  };
};
