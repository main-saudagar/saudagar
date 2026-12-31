/** Memainkan `events[]` satu per satu. Mengubah salinan tampilan, tidak pernah aturan. */
import * as THREE from 'three';
import { audio } from '../audio/audio';
import { BOARD, GROUP_NAME, JAIL_FINE, MAX_DOUBLES, prop } from '../engine/board';
import { dollar } from '../engine/format';
import type { GameEvent, GameState } from '../engine/types';
import type { UI } from '../ui/ui';
import { esc } from '../ui/dom';
import type { Swing } from './dice';
import { tempo, wait } from './tempo';
import { CHARS } from './theme';
import type { World } from './world';

/** Batas sewa sedang, besar, dan sangat besar; makin besar makin heboh. */
const RENT_TIERS = [1000, 5000, 10000];

export class Director {
  view!: GameState;
  private turn: number | null = null;
  private built = false;
  /** Ayunan pemain manusia untuk lemparan berikutnya. */
  swing: Swing | null = null;

  constructor(private readonly world: World, private readonly ui: UI) {}

  load(s: GameState): void {
    this.view = structuredClone(s);
    this.turn = s.phase.type === 'order' ? null : s.order[s.turnIdx]!;
    this.world.setup(this.view); this.world.follow(null); this.world.mark(this.turn, this.turn === null ? undefined : this.color(this.turn)); this.ui.renderHud(this.view, this.turn);
  }
  async play(events: GameEvent[], final: GameState, alive: () => boolean): Promise<void> {
    for (const e of events) { if (!alive()) return; await this.one(e); }
    if (!alive()) return;
    this.view = structuredClone(final);
    this.world.board.sync(this.view); this.world.board.syncLandmarks(this.view); this.world.arrange(this.view);
    this.ui.renderHud(this.view, this.turn);
  }
  private name(p: number): string { return `<b>${esc(this.view.players[p]!.name)}</b>`; }
  private color(p: number): string { return CHARS[this.ch(p)]!.color; }
  private ch(p: number): number { return this.view.players[p]!.character; }
  private setCash(p: number, cash: number, delta: number): void { this.view.players[p]!.cash = cash; this.ui.cash(p, cash, delta); }
  /** Titik dunia di bawah kartu HUD pemain, untuk tujuan koin. */
  private purse(p: number): THREE.Vector3 { return this.world.pawnTop(p); }
  private async inset(focus: THREE.Vector3, radius: number, title: string, sub: string, secs: number, tone?: string, during?: () => void, star?: number, beside?: { tile: number }): Promise<void> {
    const { world, ui } = this;
    audio.sfx('whoosh');
    ui.root.classList.add('inset-open'); const rect = world.openInset(focus, radius, star, beside); const id = world.inset; const label = ui.insetTitle(rect, title, sub, tone);
    during?.();
    await wait(secs); label.remove(); await world.closeInset(id); if (id === world.inset) ui.root.classList.remove('inset-open');
  }

  private async one(e: GameEvent): Promise<void> {
    const { world, ui, view } = this;
    switch (e.type) {
      case 'orderRolls': await ui.orderRolls(view, e.rolls, e.reroll); return;
      case 'orderSet': view.order = [...e.order]; return;
      case 'round': view.round = e.round; if (e.round > 1) audio.sfx('round'); return;
      case 'turn': {
        this.turn = e.player; this.built = false; view.turnIdx = view.order.indexOf(e.player);
        ui.renderHud(view, this.turn); world.follow(null); world.focus(view.players[e.player]!.pos); world.mark(e.player, this.color(e.player)); world.pawns.get(e.player)!.feel('point', 0.9);
        const who = view.players[e.player]!; const mine = ui.mine(who.id); const humans = view.players.filter((p) => p.kind === 'human' && !p.bankrupt).length;
        audio.turn(who.character, mine); audio.say(ui.remote && mine ? `${who.name}, sekarang giliranmu` : `Ini giliran ${who.name}`);
        if (ui.tv || (mine && (humans > 1 || view.round === 1))) await ui.turnBanner(view, e.player); else await wait(0.5);
        return;
      }
      case 'dice': {
        // Komputer juga mengocok dadunya selama nampan terangkat.
        if (!world.tray.held) { world.tray.hand.set(0, 0, 0.2); world.tray.shake(true); }
        await world.tray.open(world.camera);
        const swing = this.swing ?? { x: (Math.random() - 0.5) * 8, z: -2 - Math.random() * 4 };
        this.swing = null; await world.tray.throw(e.dice, swing);
        const double = e.dice[0] === e.dice[1]; if (double) audio.sfx('double');
        await ui.diceSum(e.dice, e.purpose === 'jail' ? (double ? 'Kembar! Bebas' : 'Belum kembar') : !double ? '' : e.doubles >= MAX_DOUBLES ? `Kembar ke-${e.doubles}! Masuk penjara` : e.doubles > 1 ? `Kembar ke-${e.doubles}!` : 'Kembar!');
        world.tray.close(); return;
      }
      case 'move': {
        const p = view.players[e.player]!; world.focus(null); if (e.steps > 12) audio.sfx('travel');
        if (e.steps < 0) world.pawns.get(e.player)!.feel('shock');
        let left = Math.abs(e.steps); const follow = () => { ui.setBubble(left > 0 ? String(left) : null, world.screen(world.pawnTop(e.player))); };
        world.onFrame = follow;
        // Kamera mendekat hanya selama bidak berjalan.
        world.follow(e.player); if (world.close) await wait(0.12);
        await world.walk(e.player, e.from, e.steps, (n) => { left = n; audio.sfx('step'); });
        world.onFrame = () => {}; ui.setBubble(null); p.pos = e.to; world.arrange(view); if (world.close) await wait(0.12); world.follow(null); return;
      }
      case 'visit': world.focus(e.tile); return;
      case 'cash': {
        this.setCash(e.player, e.cash, e.delta);
        if (e.reason === 'buy' || e.reason === 'sell' || e.reason === 'bankrupt') return;
        audio.sfx(e.delta > 0 ? 'coin' : 'pay'); const a = world.pawns.get(e.player)!;
        if (e.delta > 0) { a.feel('happy', 0.9); world.burst(this.purse(e.player), 14); if (e.reason === 'salary') ui.toast(`${this.name(e.player)} lewat MULAI, ${dollar(e.delta)}`, this.ch(e.player)); } else { a.feel('sad', 0.9); const why = { tax: 'membayar pajak', jail: 'membayar denda penjara', card: 'membayar', salary: '' }[e.reason]; ui.toast(`${this.name(e.player)} ${why} ${dollar(-e.delta)}`, this.ch(e.player)); await world.stream(this.purse(e.player), new THREE.Vector3(6.4, 0.6, 3.6), 7); }
        await wait(0.25); return;
      }
      case 'transfer': {
        if (e.reason === 'rent') {
          const h = view.holdings[e.tile!]!; const what = `${h.houses === 5 ? 'Sewa hotel' : h.houses ? `Sewa ${h.houses} rumah` : 'Sewa'} ${BOARD[e.tile!]!.name}`;
          const tier = RENT_TIERS.filter((x) => e.amount >= x).length; const [a, b] = [world.pawns.get(e.from)!, world.pawns.get(e.to)!];
          if (tier >= 2) { a.feel('shock', 3); audio.sfx('rent'); await ui.ribbon(view, e.from, e.to, e.amount, what, tier === 3); } else { a.feel('sad', 1.2); audio.sfx('pay'); }
          if (tier === 0) ui.toast(`${this.name(e.from)} membayar sewa ${dollar(e.amount)} ke ${this.name(e.to)}`, this.ch(e.from));
          this.setCash(e.from, e.fromCash, -e.amount);
          await ui.payFlight(e.from, e.to, [6, 16, 24, 34][tier]!, tier === 1 ? { label: what, amount: e.amount } : null);
          this.setCash(e.to, e.toCash, e.amount); audio.sfx(tier === 3 ? 'complete' : 'coin'); b.feel(tier >= 2 ? 'win' : 'happy', 1.2); world.burst(this.purse(e.to), [6, 14, 28, 50][tier]);
          await wait(0.25); return;
        }
        this.setCash(e.from, e.fromCash, -e.amount); this.setCash(e.to, e.toCash, e.amount); audio.sfx('coin');
        if (e.reason !== 'bankrupt') { world.pawns.get(e.from)!.feel('sad', 1); world.pawns.get(e.to)!.feel('happy', 1); await world.stream(this.purse(e.from), this.purse(e.to), 9); }
        return;
      }
      case 'owner': {
        const h = view.holdings[e.tile]!; h.owner = e.owner;
        world.board.sync(view); ui.renderHud(view, this.turn);
        if (e.how === 'sell') { audio.sfx('coin'); world.burst(world.lotPos(e.tile), 10); world.board.syncLandmarks(view); ui.toast(`${prop(e.tile).name} dijual ke bank`); await wait(0.3); } else if (e.how === 'buy') {
          const p = e.owner!; audio.sfx('buy'); const focus = world.lotPos(e.tile).setY(0.85); const secs = view.players[p]!.kind === 'human' ? 2.3 : 1.7;
          world.pawns.get(p)!.feel('happy', secs);
          await this.inset(focus, 3.7, 'DIBELI!', prop(e.tile).name, secs, undefined, () => { world.reveal(e.tile, secs - 0.25); world.raiseFlag(e.tile); world.burst(focus, 26); }, p, { tile: e.tile });
        } else await wait(0.12);
        return;
      }
      case 'groupComplete': {
        world.board.syncLandmarks(view); const l = world.board.landmarks[e.group]; if (!l) return;
        audio.sfx('complete'); world.pawns.get(e.player)!.feel('win', 2);
        await this.inset(l.position.clone().setY(1.1), 4.2, 'WILAYAH LENGKAP!', `${GROUP_NAME[e.group]} milik ${view.players[e.player]!.name}`, 1.8, undefined, () => world.burst(l.position.clone().setY(1.5), 30)); return;
      }
      case 'jailed': {
        const p = view.players[e.player]!; audio.sfx('siren'); audio.say(`${p.name} masuk penjara`); ui.toast(`${this.name(e.player)} masuk penjara${e.why === 'doubles' ? `, ${MAX_DOUBLES} kali angka kembar` : ''}`, this.ch(e.player)); world.focus(null); await world.fly(e.player, 10);
        Object.assign(p, { pos: 10, inJail: true, jailTurns: 0 }); audio.sfx('jail'); world.arrange(view); ui.renderHud(view, this.turn); await wait(0.6); return;
      }
      case 'jailStay': view.players[e.player]!.jailTurns = e.failed; audio.sfx('stay'); world.pawns.get(e.player)!.feel('sad', 1.6); ui.renderHud(view, this.turn); await ui.notice(view, e.player, 'sad', 'Tetap di penjara', `Bukan angka kembar. Gagal ${e.failed} dari 3 kali.`); return;
      case 'jailFree': {
        Object.assign(view.players[e.player]!, { inJail: false, jailTurns: 0 });
        const why = { pay: `Sudah membayar ${dollar(JAIL_FINE)}.`, card: 'Memakai kartu bebas penjara.', double: 'Melempar angka kembar.', served: 'Sudah mencoba 3 kali, jadi bebas tanpa membayar.' }[e.how];
        audio.sfx('free'); world.arrange(view); ui.renderHud(view, this.turn); world.pawns.get(e.player)!.feel('happy', 1); await ui.notice(view, e.player, 'happy', 'Keluar dari penjara', why); return;
      }
      case 'card': await ui.card(view, e.player, e.deck, e.card); return;
      case 'notYet': ui.toast(`${this.name(e.player)} belum boleh membeli di putaran pertama`, this.ch(e.player)); await wait(0.5); return;
      case 'liquidate':
        for (const t of e.tiles) view.holdings[t] = { owner: null, houses: 0 };
        this.setCash(e.player, e.cash, 0); world.board.sync(view); world.board.syncLandmarks(view); ui.renderHud(view, this.turn); ui.toast(`Semua milik ${this.name(e.player)} kembali dijual`, this.ch(e.player)); await wait(0.5); return;
      case 'level': {
        view.holdings[e.tile]!.houses = e.level;
        this.setCash(e.player, e.cash, e.amount); world.board.sync(view); ui.renderHud(view, this.turn);
        if (e.how === 'sell') { audio.sfx('coin'); world.burst(world.lotPos(e.tile), 10); await wait(0.3); return; }
        const hotel = e.level === 5; audio.sfx(hotel ? 'hotel' : 'build'); world.pawns.get(e.player)!.feel('happy', 1);
        if (hotel || !this.built) { this.built = true; await this.inset(world.lotPos(e.tile), hotel ? 4 : 3.4, hotel ? 'HOTEL!' : 'DIBANGUN!', hotel ? prop(e.tile).name : `${prop(e.tile).name}: +${e.count} rumah, sekarang ${e.level}`, hotel ? 1.6 : 1.2, undefined, () => { world.dropBuildings(e.tile, e.count); if (hotel) world.burst(world.lotPos(e.tile), 24); }); } else { world.dropBuildings(e.tile, e.count); await wait(0.45); }
        return;
      }
      case 'tradeOffer': audio.sfx('offer'); if (ui.mine(e.offer.to)) audio.say(`${view.players[e.offer.to]!.name}, ada tawaran tukar`); ui.toast(`${this.name(e.offer.from)} menawarkan tukar ke ${this.name(e.offer.to)}`, this.ch(e.offer.from)); await wait(0.5); return;
      case 'tradeResult': audio.sfx(e.accepted ? 'yes' : 'no'); ui.toast(e.accepted ? `${this.name(e.offer.to)} setuju tukar` : `${this.name(e.offer.to)} menolak tukar`, this.ch(e.offer.to)); await wait(0.4); return;
      case 'debt': audio.sfx('debt'); if (ui.mine(e.debt.debtor)) audio.say(`${view.players[e.debt.debtor]!.name}, uangmu kurang`); else ui.toast(`${this.name(e.debt.debtor)} butuh uang untuk membayar ${dollar(e.debt.amount)}`, this.ch(e.debt.debtor)); world.pawns.get(e.debt.debtor)!.feel('shock', 1.2); await wait(0.5); return;
      case 'bankrupt': {
        const a = world.pawns.get(e.player)!; audio.sfx('bankrupt'); audio.say(`${view.players[e.player]!.name} bangkrut`); a.feel('fall');
        await this.inset(a.root.position.clone().setY(1), 3.8, 'BANGKRUT!', view.players[e.player]!.name, 2.2, 'red', undefined, e.player);
        view.players[e.player]!.bankrupt = true; world.arrange(view); ui.renderHud(view, this.turn); return;
      }
      case 'gameOver': world.follow(null); world.mark(null); tempo.calm(); await wait(0.6); return;
    }
  }
}
