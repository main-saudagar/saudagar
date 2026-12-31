import { describe, expect, it } from 'vitest';
import { decide } from '../src/ai/ai';
import type { GameState, TradeSide } from '../src/engine/types';
import { game, give, holdCard, houses, roll } from './helpers';

describe('pemain komputer', () => {
  it('membeli jika tersisa minimal $2.000', () => {
    for (const [cash, type] of [[3000, 'BUY'], [2999, 'DECLINE']] as const) {
      const s = game(); s.players[0]!.cash = cash;
      expect(decide(roll(s, 3, 1, 2).state).type).toBe(type);
    }
  });
  it('membangun jika tersisa minimal $3.000, dengan atau tanpa wilayah lengkap', () => {
    for (const [cash, build] of [[3500, true], [3499, false]] as const) {
      const s = game(3, { fullGroup: true }); s.players[0]!.cash = cash; give(s, 0, 1, 3);
      expect(decide(s).type).toBe(build ? 'BUILD' : 'ROLL');
      const free = game(3, { fullGroup: false }); free.players[0]!.cash = cash; give(free, 0, 6);
      expect(decide(roll(free, 3, 1, 2).state).type).toBe(build ? 'BUILD' : 'DECLINE');
    }
  });
  it('mendarat di kota sendiri: bangun sebanyak mungkin, hotel jika sudah 4 rumah', () => {
    const land = (cash: number, level: number) => { const s = game(); s.players[0]!.cash = cash; give(s, 0, 6); houses(s, { 6: level }); return decide(roll(s, 3, 1, 2).state); };
    expect(land(15000, 0)).toMatchObject({ type: 'BUILD', tile: 6, count: 4 });
    expect(land(4200, 0)).toMatchObject({ type: 'BUILD', count: 2 });
    expect(land(15000, 3)).toMatchObject({ type: 'BUILD', count: 1 });
    expect(land(15000, 4)).toMatchObject({ type: 'BUILD', count: 1 });
  });
  it('di Parkir Bebas: beli yang terbaik, atau ke MULAI bila tidak ada yang bisa dibeli', () => {
    const go = (setup: (s: GameState) => void) => { const s = game(); setup(s); return decide(roll(s, 17, 1, 2).state); };
    expect(go(() => {})).toMatchObject({ type: 'TRAVEL', tile: 39 });
    expect(go((s) => { s.players[0]!.cash = 500; })).toMatchObject({ type: 'TRAVEL', tile: 0 });
    // Belum menyelesaikan putaran pertama: hanya yang melewati MULAI yang bisa dibeli.
    const first = go((s) => { s.players[0]!.lapped = false; });
    expect(first.type === 'TRAVEL' && first.tile < 20).toBe(true);
  });
  it('menerima tukar yang setara, kecuali melengkapi wilayah lawan', () => {
    const ask = (offerGive: TradeSide, get: TradeSide, setup: (s: GameState) => void = () => {}) => {
      const s = game(); give(s, 0, 5); give(s, 1, 1, 12); setup(s);
      s.phase = { type: 'trade', offer: { from: 0, to: 1, give: offerGive, get } };
      return decide(s);
    };
    const [money, tile] = [(cash: number): TradeSide => ({ cash, tile: null }), (t: number): TradeSide => ({ cash: 0, tile: t })];
    expect(ask(money(600), tile(1))).toEqual({ type: 'ACCEPT_TRADE', player: 1 });
    expect(ask(money(590), tile(1)).type).toBe('REJECT_TRADE');
    expect(ask(tile(5), tile(12)).type).toBe('ACCEPT_TRADE');
    expect(ask(money(9000), tile(1), (s) => give(s, 0, 3)).type).toBe('REJECT_TRADE');
    expect(ask(tile(3), tile(1), (s) => give(s, 0, 3)).type).toBe('ACCEPT_TRADE');
  });
  it('uang kurang: jual otomatis; di penjara: kartu, bayar, atau coba kembar', () => {
    const s = game(); s.players[0]!.cash = 0; give(s, 0, 39); houses(s, { 39: 1 });
    expect(decide(roll(s, 1, 1, 2).state).type).toBe('SELL_AUTO');
    const j = game(); Object.assign(j.players[0]!, { pos: 10, inJail: true });
    expect(decide(j).type).toBe('PAY_JAIL');
    j.players[0]!.cash = 1000;
    expect(decide(j).type).toBe('ROLL');
    holdCard(j, 0, 'dana');
    expect(decide(j).type).toBe('USE_JAIL_CARD');
  });
});
