import { BOARD, DEFAULT_RULES, JAIL_FINE, JAIL_TILE, MAX_DOUBLES, PROPERTIES, QUICK_ROUNDS, SALARY, START_CASH, prop } from './board';
import { CARDS, jailCardId } from './cards';
import { rollDie, shuffle } from './rng';
import {
  actor, alive, assetValue, cheapestSale, currentPlayer, ownedBy, ownsGroup, rentOf, saleValue, tradeProblem, wealth,
  whyNotBuild, whyNotPayJail, whyNotSell, whyNotTrade, whyNotTravel,
} from './rules';
import type { Action, Debt, DeckId, GameEvent, GameState, HouseRules, Mode, PlayerSetup, TradeOffer } from './types';

export class RuleError extends Error {}
const need = (why: string | null): void => { if (why) throw new RuleError(why); };

export function createGame(setup: PlayerSetup[], mode: Mode, seed: number, rules: HouseRules = DEFAULT_RULES): GameState {
  if (setup.length < 2 || setup.length > 8) throw new RuleError('Butuh 2 sampai 8 pemain');
  const rngBox = { rng: seed | 0 };
  const deck = (d: DeckId) => shuffle(rngBox, CARDS[d].map((c) => c.id));
  const decks = { kesempatan: deck('kesempatan'), dana: deck('dana') };
  return {
    version: 4,
    rng: rngBox.rng,
    mode,
    rules: { ...rules },
    round: 1,
    players: setup.map((p, id) => ({
      ...p, id, cash: START_CASH, pos: 0, inJail: false, jailTurns: 0, jailCards: [], lapped: false, bankrupt: false, outRank: 0,
    })),
    order: setup.map((_, i) => i),
    turnIdx: 0,
    holdings: Object.fromEntries(PROPERTIES.map((t) => [t.id, { owner: null, houses: 0 }])),
    decks,
    dice: [1, 1],
    extraRoll: false,
    doubles: 0,
    turnOver: false,
    debts: [],
    pendingMove: null,
    pendingOffer: null,
    phase: { type: 'order' },
  };
}

/** Satu-satunya pintu perubahan state. Melempar RuleError bila aksi melanggar aturan. */
export function reduce(prev: GameState, action: Action): { state: GameState; events: GameEvent[] } {
  if (actor(prev) !== action.player) throw new RuleError('Bukan giliranmu');
  const run = new Run(structuredClone(prev));
  run.apply(action);
  return { state: run.s, events: run.ev };
}

class Run {
  readonly ev: GameEvent[] = [];
  constructor(readonly s: GameState) {}

  apply(a: Action): void {
    const { s, ev } = this;
    const p = s.players[a.player]!;
    switch (a.type) {
      case 'ROLL_ORDER': {
        this.phase('order');
        this.rollOrder();
        return;
      }
      case 'ROLL': {
        this.phase('preRoll');
        this.roll();
        return this.settle();
      }
      case 'PAY_JAIL': {
        need(whyNotPayJail(s, p.id));
        this.cash(p.id, -JAIL_FINE, 'jail');
        this.free(p.id, 'pay');
        return;
      }
      case 'USE_JAIL_CARD': {
        this.phase('preRoll');
        if (!p.inJail || !p.jailCards.length) throw new RuleError('Tidak punya kartu bebas penjara');
        this.returnJailCard(p.jailCards.shift()!);
        this.free(p.id, 'card');
        return;
      }
      case 'BUY': {
        const ph = this.phase('buy');
        const { price } = prop(ph.tile);
        if (p.cash < price) throw new RuleError('Uang tidak cukup');
        s.pendingOffer = null;
        this.cash(p.id, -price, 'buy');
        this.acquire(ph.tile, p.id, 'buy');
        return this.settle();
      }
      case 'DECLINE': {
        if (!['buy', 'build', 'travel'].includes(s.phase.type)) throw new RuleError('Aksi tidak berlaku sekarang');
        s.pendingOffer = null;
        return this.settle();
      }
      case 'BUILD': {
        const count = a.count ?? 1;
        need(whyNotBuild(s, p.id, a.tile, count));
        const t = prop(a.tile);
        if (t.kind !== 'city') return;
        const level = (s.holdings[a.tile]!.houses += count);
        const cost = t.houseCost * count;
        p.cash -= cost;
        ev.push({ type: 'level', tile: a.tile, player: p.id, how: 'build', level, count, amount: -cost, cash: p.cash });
        if (s.phase.type !== 'build') return;
        s.pendingOffer = null;
        return this.settle();
      }
      case 'TRAVEL': {
        need(whyNotTravel(s, p.id, a.tile));
        s.pendingOffer = null;
        s.pendingMove = (a.tile - p.pos + 40) % 40;
        return this.settle();
      }
      case 'SELL': {
        need(whyNotSell(s, p.id, a.tile));
        this.sell(p.id, a.tile);
        return p.cash < this.phase('debt').debt.amount ? undefined : this.settle();
      }
      case 'SELL_AUTO': {
        const { debt } = this.phase('debt');
        while (p.cash < debt.amount) this.sell(p.id, cheapestSale(s, p.id));
        return this.settle();
      }
      case 'PROPOSE_TRADE': {
        if (a.offer.from !== p.id) throw new RuleError('Tawaran harus atas namamu');
        need(whyNotTrade(s, a.offer));
        s.phase = { type: 'trade', offer: structuredClone(a.offer) };
        ev.push({ type: 'tradeOffer', offer: a.offer });
        return;
      }
      case 'ACCEPT_TRADE': {
        const ph = this.phase('trade');
        need(tradeProblem(s, ph.offer));
        s.phase = { type: 'preRoll' };
        ev.push({ type: 'tradeResult', offer: ph.offer, accepted: true });
        this.executeTrade(ph.offer);
        return;
      }
      case 'REJECT_TRADE': {
        const ph = this.phase('trade');
        s.phase = { type: 'preRoll' };
        ev.push({ type: 'tradeResult', offer: ph.offer, accepted: false });
        return;
      }
    }
  }

  private phase<T extends GameState['phase']['type']>(type: T): Extract<GameState['phase'], { type: T }> {
    if (this.s.phase.type !== type) throw new RuleError('Aksi tidak berlaku sekarang');
    return this.s.phase as Extract<GameState['phase'], { type: T }>;
  }

  private rollOrder(): void {
    const { s, ev } = this;
    const history: number[][] = s.players.map(() => []);
    const tied = (): number[] => {
      const seen = new Map<string, number[]>();
      history.forEach((h, id) => { const k = h.join(','); seen.set(k, [...(seen.get(k) ?? []), id]); });
      return [...seen.values()].filter((g) => g.length > 1).flat();
    };
    for (let group = s.players.map((p) => p.id), reroll = false; group.length; group = tied(), reroll = true) {
      const rolls = group.map((player) => {
        const dice: [number, number] = [rollDie(s), rollDie(s)];
        history[player]!.push(dice[0] + dice[1]);
        return { player, dice };
      });
      ev.push({ type: 'orderRolls', rolls, reroll });
    }
    s.order = s.players.map((p) => p.id).sort((a, b) => {
      const [x, y] = [history[a]!, history[b]!];
      for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return y[i]! - x[i]!;
      return 0;
    });
    s.turnIdx = 0;
    s.phase = { type: 'preRoll' };
    ev.push({ type: 'orderSet', order: s.order }, { type: 'round', round: 1 }, { type: 'turn', player: s.order[0]! });
  }

  private roll(): void {
    const { s, ev } = this;
    const id = currentPlayer(s);
    const p = s.players[id]!;
    const d: [number, number] = [rollDie(s), rollDie(s)];
    const double = d[0] === d[1];
    s.dice = d;
    s.extraRoll = false;
    if (p.inJail) {
      ev.push({ type: 'dice', player: id, dice: d, purpose: 'jail', doubles: 0 });
      if (double) {
        this.free(id, 'double');
        s.pendingMove = d[0] + d[1];
      } else if (++p.jailTurns >= 3) {
        this.free(id, 'served');
        s.pendingMove = d[0] + d[1];
      } else ev.push({ type: 'jailStay', player: id, failed: p.jailTurns });
      return;
    }
    s.doubles = double ? s.doubles + 1 : 0;
    ev.push({ type: 'dice', player: id, dice: d, purpose: 'move', doubles: s.doubles });
    if (s.doubles >= MAX_DOUBLES) return this.jail(id, 'doubles');
    s.extraRoll = double;
    s.pendingMove = d[0] + d[1];
  }

  private free(id: number, how: 'pay' | 'card' | 'double' | 'served'): void {
    const p = this.s.players[id]!;
    p.inJail = false;
    p.jailTurns = 0;
    this.ev.push({ type: 'jailFree', player: id, how });
  }

  private jail(id: number, why: 'tile' | 'card' | 'doubles'): void {
    const p = this.s.players[id]!;
    this.ev.push({ type: 'jailed', player: id, from: p.pos, why });
    p.pos = JAIL_TILE;
    p.inJail = true;
    p.jailTurns = 0;
    this.s.extraRoll = false;
    this.s.turnOver = true;
  }

  private returnJailCard(deck: DeckId): void { this.s.decks[deck].push(jailCardId(deck)); }

  private cash(id: number, delta: number, reason: Extract<GameEvent, { type: 'cash' }>['reason']): void {
    const p = this.s.players[id]!;
    p.cash += delta;
    this.ev.push({ type: 'cash', player: id, delta, cash: p.cash, reason });
  }

  private transfer(from: number, to: number, amount: number, reason: Extract<GameEvent, { type: 'transfer' }>['reason'], tile?: number): void {
    const a = this.s.players[from]!;
    const b = this.s.players[to]!;
    a.cash -= amount;
    b.cash += amount;
    this.ev.push({ type: 'transfer', from, to, amount, fromCash: a.cash, toCash: b.cash, reason, ...(tile === undefined ? {} : { tile }) });
  }

  private acquire(tile: number, owner: number, how: 'buy' | 'trade'): void {
    this.s.holdings[tile]!.owner = owner;
    this.ev.push({ type: 'owner', tile, owner, how });
    const g = prop(tile).group;
    if (ownsGroup(this.s, owner, g)) this.ev.push({ type: 'groupComplete', player: owner, group: g });
  }

  /** Jual satu rumah, atau tanahnya bila sudah kosong, setengah harga beli. */
  private sell(id: number, tile: number): void {
    const { s, ev } = this;
    const h = s.holdings[tile]!;
    const amount = saleValue(s, tile);
    if (h.houses > 0) {
      h.houses--;
      s.players[id]!.cash += amount;
      ev.push({ type: 'level', tile, player: id, how: 'sell', level: h.houses, count: 1, amount, cash: s.players[id]!.cash });
      return;
    }
    h.owner = null;
    this.cash(id, amount, 'sell');
    ev.push({ type: 'owner', tile, owner: null, how: 'sell' });
  }

  private move(steps: number): void {
    const { s, ev } = this;
    const id = currentPlayer(s);
    const p = s.players[id]!;
    const from = p.pos;
    p.pos = (from + steps + 40) % 40;
    ev.push({ type: 'move', player: id, from, to: p.pos, steps });
    if (steps > 0 && from + steps >= 40) { p.lapped = true; this.cash(id, SALARY, 'salary'); }
    this.land(id);
  }

  private land(id: number): void {
    const { s, ev } = this;
    const { pos } = s.players[id]!;
    const t = BOARD[pos]!;
    ev.push({ type: 'visit', player: id, tile: pos });
    switch (t.kind) {
      case 'city':
      case 'transport':
      case 'utility': {
        const h = s.holdings[pos]!;
        if (h.owner === null) {
          if (s.rules.lapFirst && !s.players[id]!.lapped) ev.push({ type: 'notYet', player: id, tile: pos });
          else s.pendingOffer = { type: 'buy', tile: pos };
          return;
        }
        if (h.owner === id) {
          const buildable = t.kind === 'city' && h.houses < 5 && s.players[id]!.cash >= t.houseCost;
          if (!s.rules.fullGroup && buildable) s.pendingOffer = { type: 'build', tile: pos };
          return;
        }
        const amount = rentOf(s, pos, s.dice[0] + s.dice[1]);
        s.debts.push({ debtor: id, creditor: h.owner, amount, reason: 'rent', tile: pos });
        return;
      }
      case 'tax': s.debts.push({ debtor: id, creditor: null, amount: t.amount, reason: 'tax', tile: pos }); return;
      case 'card': return this.draw(id, t.deck);
      case 'gotojail': return this.jail(id, 'tile');
      case 'parking': s.pendingOffer = { type: 'travel', tile: pos }; return;
      case 'go': case 'jail': return;
    }
  }

  private draw(id: number, deck: DeckId): void {
    const { s, ev } = this;
    const p = s.players[id]!;
    const cardId = s.decks[deck].shift()!;
    const { effect: e } = CARDS[deck][cardId]!;
    ev.push({ type: 'card', player: id, deck, card: cardId });
    if (e.type === 'jailFree') p.jailCards.push(deck); else s.decks[deck].push(cardId);
    switch (e.type) {
      case 'moveTo': return this.move((e.tile - p.pos + 40) % 40 || 40);
      case 'back': return this.move(-e.steps);
      case 'jail': return this.jail(id, 'card');
      case 'jailFree': return;
      case 'money': {
        if (e.amount > 0) this.cash(id, e.amount, 'card');
        else s.debts.push({ debtor: id, creditor: null, amount: -e.amount, reason: 'card' });
        return;
      }
      case 'collectEach':
        for (const o of alive(s)) if (o !== id) s.debts.push({ debtor: o, creditor: id, amount: e.amount, reason: 'card' });
    }
  }

  /** Menjalankan semua urusan tertunda sampai ada pemain yang harus memutuskan. */
  private settle(): void {
    const { s } = this;
    for (;;) {
      if (s.phase.type === 'gameOver') return;
      const debt = s.debts[0];
      if (debt) {
        if (!this.collect(debt)) return;
        continue;
      }
      if (s.pendingMove !== null) {
        const steps = s.pendingMove;
        s.pendingMove = null;
        this.move(steps);
        continue;
      }
      if (s.pendingOffer) { s.phase = { ...s.pendingOffer }; return; }
      if (s.turnOver || !s.extraRoll || s.players[currentPlayer(s)]!.bankrupt) return this.nextTurn();
      s.phase = { type: 'preRoll' };
      return;
    }
  }

  /** true bila utang terdepan selesai (dibayar, hangus, atau berujung bangkrut). */
  private collect(debt: Debt): boolean {
    const { s, ev } = this;
    const p = s.players[debt.debtor]!;
    if (p.bankrupt || (debt.creditor !== null && s.players[debt.creditor]!.bankrupt)) { s.debts.shift(); return true; }
    if (p.cash >= debt.amount) {
      s.debts.shift();
      if (debt.creditor === null) this.cash(p.id, -debt.amount, debt.reason === 'rent' ? 'card' : debt.reason);
      else this.transfer(p.id, debt.creditor, debt.amount, debt.reason, debt.tile);
      return true;
    }
    if (p.cash + assetValue(s, p.id) / 2 < debt.amount) { s.debts.shift(); this.bankrupt(p.id, debt.creditor); return true; }
    s.phase = { type: 'debt', debt };
    ev.push({ type: 'debt', debt });
    return false;
  }

  private bankrupt(id: number, creditor: number | null): void {
    const { s, ev } = this;
    const p = s.players[id]!;
    const tiles = ownedBy(s, id);
    ev.push({ type: 'bankrupt', player: id, creditor });
    if (tiles.length) {
      const amount = assetValue(s, id) / 2;
      p.cash += amount;
      for (const t of tiles) s.holdings[t] = { owner: null, houses: 0 };
      ev.push({ type: 'liquidate', player: id, tiles, amount, cash: p.cash });
    }
    p.bankrupt = true;
    p.inJail = false;
    p.outRank = s.players.filter((x) => x.bankrupt).length;
    s.debts = s.debts.filter((d) => d.debtor !== id && d.creditor !== id);
    if (currentPlayer(s) === id) { s.pendingMove = null; s.pendingOffer = null; s.extraRoll = false; }

    if (p.cash > 0) {
      if (creditor !== null) this.transfer(id, creditor, p.cash, 'bankrupt');
      else this.cash(id, -p.cash, 'bankrupt');
    }
    p.jailCards.splice(0).forEach((d) => this.returnJailCard(d));
    if (alive(s).length === 1) this.finish();
  }

  private executeTrade(o: TradeOffer): void {
    if (o.give.cash) this.transfer(o.from, o.to, o.give.cash, 'trade');
    if (o.get.cash) this.transfer(o.to, o.from, o.get.cash, 'trade');
    if (o.give.tile !== null) this.acquire(o.give.tile, o.to, 'trade');
    if (o.get.tile !== null) this.acquire(o.get.tile, o.from, 'trade');
  }

  private nextTurn(): void {
    const { s, ev } = this;
    s.extraRoll = false;
    s.doubles = 0;
    s.turnOver = false;
    do {
      s.turnIdx++;
      if (s.turnIdx >= s.order.length) {
        s.turnIdx = 0;
        if (s.mode === 'cepat' && s.round >= QUICK_ROUNDS) return this.finish();
        s.round++;
        ev.push({ type: 'round', round: s.round });
      }
    } while (s.players[currentPlayer(s)]!.bankrupt);
    s.phase = { type: 'preRoll' };
    ev.push({ type: 'turn', player: currentPlayer(s) });
  }

  private finish(): void {
    const { s, ev } = this;
    s.debts = [];
    s.pendingMove = null;
    s.pendingOffer = null;
    const ranking = [...s.players].sort((a, b) =>
      Number(a.bankrupt) - Number(b.bankrupt)
      || b.outRank - a.outRank
      || wealth(s, b.id) - wealth(s, a.id)
      || b.cash - a.cash
      || s.order.indexOf(a.id) - s.order.indexOf(b.id)).map((p) => p.id);
    s.phase = { type: 'gameOver', winner: ranking[0]!, ranking };
    ev.push({ type: 'gameOver', winner: ranking[0]!, ranking });
  }
}

/** Dipakai test: melempar error bila state tidak konsisten. */
export function assertInvariants(s: GameState): void {
  const fail = (m: string): never => { throw new Error(m); };
  for (const p of s.players) {
    if (!Number.isInteger(p.cash) || p.cash < 0) fail(`uang ${p.name} = ${p.cash}`);
    if (p.bankrupt && (p.cash !== 0 || ownedBy(s, p.id).length || p.jailCards.length)) fail('pemain bangkrut masih punya aset');
  }
  for (const t of PROPERTIES) {
    const h = s.holdings[t.id]!;
    if (!Number.isInteger(h.houses) || h.houses < 0 || h.houses > (t.kind === 'city' ? 5 : 0)) fail(`bangunan ${t.name} = ${h.houses}`);
    if (h.owner === null && h.houses > 0) fail(`bangunan tanpa pemilik di ${t.name}`);
  }
  for (const d of ['kesempatan', 'dana'] as const) {
    const n = s.decks[d].length + s.players.reduce((a, p) => a + p.jailCards.filter((x) => x === d).length, 0);
    if (n !== CARDS[d].length || new Set(s.decks[d]).size !== s.decks[d].length) fail(`tumpukan ${d} rusak`);
  }
}
