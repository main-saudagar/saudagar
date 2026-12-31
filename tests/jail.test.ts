import { expect, it } from 'vitest';
import { decide } from '../src/ai/ai';
import { createGame, reduce } from '../src/engine/engine';
import { actor } from '../src/engine/rules';

/** Tahanan hanya boleh bebas lewat bayar, kartu, angka kembar, atau kegagalan ketiga. */
it('tidak ada yang keluar penjara tanpa alasan sah, pada 300 permainan', () => {
  const how = { pay: 0, card: 0, double: 0, served: 0, bankrupt: 0 };
  for (let seed = 1; seed <= 300; seed++) {
    let s = createGame([0, 1, 2, 3].map((c) => ({ name: `P${c}`, character: c, kind: 'ai' as const })), 'cepat', seed, { fullGroup: seed % 3 === 0, lapFirst: seed % 2 === 0, trade: true });
    while (actor(s) !== null) {
      let a = decide(s);
      // Separuh permainan memilih mencoba angka kembar, supaya kegagalan ketiga sering terjadi.
      if (a.type === 'PAY_JAIL' && seed % 2) a = { type: 'ROLL', player: a.player };
      const { state, events } = reduce(s, a);
      for (const p of s.players) {
        const q = state.players[p.id]!; if (!p.inJail) continue;
        const free = events.find((e) => e.type === 'jailFree' && e.player === p.id);
        if (q.inJail && !free) { expect(q.pos).toBe(10); continue; }
        if (!free) { expect(q.bankrupt).toBe(true); how.bankrupt++; continue; }
        if (free.type !== 'jailFree') continue;
        how[free.how]++;
        expect(a.player).toBe(p.id);
        if (free.how === 'pay') expect(a.type).toBe('PAY_JAIL');
        if (free.how === 'card') expect(a.type).toBe('USE_JAIL_CARD');
        if (free.how === 'double') expect(state.dice[0]).toBe(state.dice[1]);
        if (free.how === 'served') { expect(p.jailTurns).toBe(2); expect(events.some((e) => e.type === 'cash' && e.reason === 'jail')).toBe(false); expect(state.dice[0]).not.toBe(state.dice[1]); }
      }
      s = state;
    }
  }
  for (const k of ['pay', 'card', 'double', 'served'] as const) expect(how[k], k).toBeGreaterThan(5);
}, 60_000);
