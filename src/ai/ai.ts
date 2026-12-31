/** Pemain komputer: fungsi murni state → aksi, memakai aksi yang sama dengan manusia. */
import { BOARD, GROUP_TILES, JAIL_FINE, SALARY, isProperty, prop } from '../engine/board';
import { actor, buildRoom, countOwned, ownedBy, rentOf, tradeProblem, whyNotBuild, whyNotPayJail } from '../engine/rules';
import type { Action, ActionBody, GameState, TradeOffer, TradeSide } from '../engine/types';

/** Uang yang harus tersisa setelah membeli, dan setelah membangun. */
const KEEP_BUY = 2000;
const KEEP_BUILD = 3000;

export function decide(s: GameState): Action {
  const p = actor(s);
  if (p === null) throw new Error('Permainan sudah selesai');
  return { ...choose(s, p), player: p };
}

function choose(s: GameState, p: number): ActionBody {
  const me = s.players[p]!;
  switch (s.phase.type) {
    case 'order': return { type: 'ROLL_ORDER' };
    case 'buy': return { type: me.cash - prop(s.phase.tile).price >= KEEP_BUY ? 'BUY' : 'DECLINE' };
    case 'build': return buildHere(s, p, s.phase.tile);
    case 'travel': return bestTrip(s, p);
    case 'debt': return { type: 'SELL_AUTO' };
    case 'trade': return { type: fair(s, s.phase.offer) ? 'ACCEPT_TRADE' : 'REJECT_TRADE' };
    case 'preRoll': {
      const tile = bestBuild(s, p);
      if (tile !== null) return { type: 'BUILD', tile };
      if (me.inJail && me.jailCards.length) return { type: 'USE_JAIL_CARD' };
      if (!whyNotPayJail(s, p) && me.cash - JAIL_FINE >= KEEP_BUY) return { type: 'PAY_JAIL' };
      return { type: 'ROLL' };
    }
    case 'gameOver': throw new Error('Permainan sudah selesai');
  }
}

function affordsBuild(s: GameState, p: number, tile: number): boolean {
  const t = prop(tile);
  return t.kind === 'city' && !whyNotBuild(s, p, tile) && s.players[p]!.cash - t.houseCost >= KEEP_BUILD;
}
/** Mendarat di kota sendiri: bangun sebanyak mungkin selama uang cadangan aman. */
function buildHere(s: GameState, p: number, tile: number): ActionBody {
  const t = prop(tile);
  if (t.kind !== 'city') return { type: 'DECLINE' };
  const count = Math.min(buildRoom(s, tile), Math.floor((s.players[p]!.cash - KEEP_BUILD) / t.houseCost));
  return count >= 1 ? { type: 'BUILD', tile, count } : { type: 'DECLINE' };
}
/** Dari Parkir Bebas: beli kota terbaik, lalu bangun kota sendiri, lalu ambil gaji di MULAI. */
function bestTrip(s: GameState, p: number): ActionBody {
  const me = s.players[p]!;
  const score = (tile: number): number => {
    const t = BOARD[tile]!;
    if (!isProperty(t)) return 0;
    const pass = tile < me.pos;
    const cash = me.cash + (pass ? SALARY : 0);
    const h = s.holdings[tile]!;
    if (h.owner === null) {
      if ((s.rules.lapFirst && !me.lapped && !pass) || cash - t.price < KEEP_BUY) return 0;
      return t.price * (1 + countOwned(s, p, t.group) / GROUP_TILES[t.group].length);
    }
    if (h.owner !== p || t.kind !== 'city' || s.rules.fullGroup || h.houses >= 5 || cash - t.houseCost < KEEP_BUILD) return 0;
    return t.rent[h.houses + 1]!;
  };
  const best = BOARD.map((t) => t.id).reduce((a, b) => (score(b) > score(a) ? b : a), 0);
  return { type: 'TRAVEL', tile: best };
}
/** Kota yang sewanya naik paling banyak untuk setiap dolar. */
function bestBuild(s: GameState, p: number): number | null {
  const gain = (id: number) => { const t = prop(id); return t.kind === 'city' ? (t.rent[s.holdings[id]!.houses + 1]! - rentOf(s, id)) / t.houseCost : 0; };
  return ownedBy(s, p).filter((t) => affordsBuild(s, p, t)).sort((a, b) => gain(b) - gain(a))[0] ?? null;
}

const worth = (x: TradeSide): number => x.cash + (x.tile === null ? 0 : prop(x.tile).price);
/** Setuju bila yang diterima setara atau lebih, dan tidak melengkapi wilayah lawan. */
function fair(s: GameState, o: TradeOffer): boolean {
  if (tradeProblem(s, o) || worth(o.give) < worth(o.get)) return false;
  if (o.get.tile === null) return true;
  const { group } = prop(o.get.tile);
  // Petak wilayah yang sama bisa sekaligus dilepas lawan.
  const lost = o.give.tile !== null && prop(o.give.tile).group === group ? 1 : 0;
  return countOwned(s, o.from, group) + 1 - lost < GROUP_TILES[group].length;
}
