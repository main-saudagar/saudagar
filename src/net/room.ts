/** Ruang jarak jauh, murni tanpa DOM atau jaringan. Pembuat ruang menjalankan engine; tamu hanya mengirim aksi dan memutar `events`. */
import type { ActionBody, GameEvent, GameState, HouseRules, Mode, PlayerSetup, TradeOffer, TradeSide } from '../engine/types';

export const PROTOCOL = 4;
export const MAX_SEATS = 8;
/** Tanpa kabar selama ini berarti terputus. */
export const SILENCE = 13_000;
export const NAME_MAX = 12;

/** `client` null untuk komputer, HOST untuk pembuat ruang. */
export interface NetSeat extends PlayerSetup { client: string | null }
export const HOST = 'host';
export interface SeatView extends PlayerSetup { away: boolean; sub: boolean }
/** `tv`: pembuat ruang hanya layar tontonan. `lead`: kursi yang mengatur ruang; di ruang TV, HP pertama yang tersambung. Yang memulai tetap pembuat ruang. */
export interface RoomView { seats: SeatView[]; mode: Mode; rules: HouseRules; you: number; tv: boolean; lead: number }
/** Perintah pemimpin ruang TV, dari HP-nya. */
export type Lead = { k: 'mode'; mode: Mode } | { k: 'rule'; rule: keyof HouseRules; on: boolean } | { k: 'ai' } | { k: 'remove'; seat: number };
export interface Fling { x: number; z: number }

export type ToHost =
  | { t: 'hello'; v: number; from: string; name: string; character: number }
  | { t: 'act'; from: string; seq: number; action: ActionBody; swing?: Fling | null }
  /** Dadu sedang dikocok di HP; hanya hiasan di layar TV. */
  | { t: 'shake'; from: string; seq: number; on: boolean }
  /** Biarkan komputer memainkan kursi yang terputus. */
  | { t: 'sub'; from: string; seat: number }
  | { t: 'lead'; from: string; cmd: Lead }
  | { t: 'ping'; from: string; seq: number }
  | { t: 'bye'; from: string };
export type ToGuest =
  | ({ t: 'room' } & RoomView)
  | { t: 'start'; seq: number; state: GameState; you: number }
  | { t: 'step'; seq: number; state: GameState; events: GameEvent[] }
  | { t: 'pong' }
  | { t: 'no'; why: string }
  | { t: 'closed' };
export type Play = Extract<ToGuest, { t: 'start' | 'step' }>;

export interface HostSave { code: string; seats: NetSeat[]; mode: Mode; rules: HouseRules; seq: number; state: GameState; tv?: boolean }

/** Isi tumpukan kartu dan dadu berikutnya tidak perlu diketahui tamu. */
const masked = (s: GameState): GameState => ({ ...s, rng: 0, decks: { kesempatan: [], dana: [] } });

const int = (x: unknown): number | null => (Number.isInteger(x) ? (x as number) : null);
/** Aksi dari jaringan dibangun ulang dari isian yang dikenal saja; null bila tidak sah. */
export function cleanAction(raw: unknown): ActionBody | null {
  const a = raw as Record<string, unknown> | null;
  if (!a || typeof a !== 'object') return null;
  switch (a.type) {
    case 'ROLL_ORDER': case 'ROLL': case 'PAY_JAIL': case 'USE_JAIL_CARD': case 'BUY': case 'DECLINE': case 'SELL_AUTO': case 'ACCEPT_TRADE': case 'REJECT_TRADE': return { type: a.type };
    case 'TRAVEL': case 'SELL': case 'BUILD': {
      const tile = int(a.tile); if (tile === null || tile < 0 || tile > 39) return null;
      if (a.type !== 'BUILD') return { type: a.type, tile };
      const count = a.count === undefined ? 1 : int(a.count); return count === null ? null : { type: 'BUILD', tile, count };
    }
    case 'PROPOSE_TRADE': {
      const o = a.offer as Partial<TradeOffer> | null; const from = int(o?.from); const to = int(o?.to);
      const side = (x: Partial<TradeSide> | undefined): TradeSide | null => { const cash = int(x?.cash); const tile = x?.tile === null ? null : int(x?.tile); return cash === null || (tile === null && x?.tile !== null) || (tile !== null && (tile < 0 || tile > 39)) ? null : { cash, tile }; };
      const give = side(o?.give); const get = side(o?.get);
      return from === null || to === null || !give || !get ? null : { type: 'PROPOSE_TRADE', offer: { from, to, give, get } };
    }
    default: return null;
  }
}

/** Ayunan dari jaringan, dibatasi ke kekuatan yang wajar. */
function cleanFling(raw: unknown): Fling | null {
  const f = raw as Partial<Fling> | null; const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (!f || !ok(f.x) || !ok(f.z)) return null;
  const k = Math.min(1, 12 / Math.max(0.01, Math.hypot(f.x, f.z))); return { x: f.x * k, z: f.z * k };
}
const RULES: readonly (keyof HouseRules)[] = ['fullGroup', 'lapFirst', 'trade'];

export class Host {
  seq = 0;
  state: GameState | null = null;
  onChange: () => void = () => {};
  /** Khusus ruang TV: pemain mengocok dadu di HP-nya. */
  onShake: (seat: number, on: boolean) => void = () => {};
  /** Ayunan yang menyertai aksi terakhir. */
  swing: Fling | null = null;
  /** Nama bawaan komputer, menurut tokoh. */
  names: readonly string[] = [];
  private readonly seen = new Map<string, number>();
  private readonly gone = new Set<string>();
  /** Langkah terakhir yang dilaporkan tamu yang tertinggal. */
  private readonly behind = new Map<string, number>();
  /** Kursi manusia terputus yang sementara dimainkan komputer. */
  private readonly subs = new Set<string>();
  private inbox: { seq: number; seat: number; action: ActionBody } | null = null;
  private waiter: { seat: number; done: (a: ActionBody | null) => void } | null = null;

  constructor(readonly code: string, readonly seats: NetSeat[], public mode: Mode, public rules: HouseRules, private readonly send: (to: string, m: ToGuest) => void, private readonly now: () => number = Date.now, readonly tv = false) {}

  static restore(s: HostSave, send: (to: string, m: ToGuest) => void, now?: () => number): Host {
    const h = new Host(s.code, s.seats, s.mode, s.rules, send, now, s.tv);
    h.seq = s.seq; h.state = s.state;
    for (const c of h.clients()) h.gone.add(c);
    return h;
  }
  save(): HostSave | null { return this.state && { code: this.code, seats: this.seats, mode: this.mode, rules: this.rules, seq: this.seq, state: this.state, tv: this.tv }; }

  private clients(): string[] { return this.seats.flatMap((s) => (s.client && s.client !== HOST ? [s.client] : [])); }
  isLocal(seat: number): boolean { return this.seats[seat]?.client === HOST; }
  isAway(seat: number): boolean { const c = this.seats[seat]?.client; return !!c && this.gone.has(c); }
  isSub(seat: number): boolean { const c = this.seats[seat]?.client; return !!c && this.subs.has(c); }
  view(you: number): RoomView { return { seats: this.seats.map(({ name, character, kind }, i) => ({ name, character, kind, away: this.isAway(i), sub: this.isSub(i) })), mode: this.mode, rules: this.rules, you, tv: this.tv, lead: this.lead() }; }
  lead(): number { return this.seats.findIndex((s) => (this.tv ? !!s.client && !this.gone.has(s.client) : s.client === HOST)); }

  freeCharacter(want = 0): number { const used = new Set(this.seats.map((s) => s.character)); return !used.has(want) ? want : [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !used.has(c)) ?? 0; }
  private freeName(want: string): string {
    const taken = (n: string) => this.seats.some((s) => s.name.toLowerCase() === n.toLowerCase());
    let name = want; for (let i = 2; taken(name); i++) name = `${want.slice(0, NAME_MAX - 2)} ${i}`;
    return name;
  }
  addComputer(names: readonly string[]): void { if (this.state || this.seats.length >= MAX_SEATS) return; const character = this.freeCharacter(); this.seats.push({ character, name: this.freeName(names[character]!), kind: 'ai', client: null }); this.changed(); }
  remove(seat: number): void { const s = this.seats[seat]; if (this.state || !s || s.client === HOST) return; if (s.client) this.send(s.client, { t: 'no', why: 'Kamu dikeluarkan dari ruang.' }); this.seats.splice(seat, 1); this.changed(); }
  changed(): void { this.tell(); this.onChange(); }
  private tell(): void { for (const [i, s] of this.seats.entries()) if (s.client && s.client !== HOST && !this.gone.has(s.client)) this.send(s.client, { t: 'room', ...this.view(i) }); }

  start(state: GameState): void { this.state = state; this.seq++; this.inbox = null; this.each((i) => this.startMsg(i)); }
  step(state: GameState, events: GameEvent[]): void { this.state = state; this.seq++; this.inbox = null; this.each(() => ({ t: 'step', seq: this.seq, state: masked(state), events })); }
  private startMsg(you: number): ToGuest { return { t: 'start', seq: this.seq, state: masked(this.state!), you }; }
  private each(m: (seat: number) => ToGuest): void { for (const [i, s] of this.seats.entries()) if (s.client && s.client !== HOST) this.send(s.client, m(i)); }
  /** Kirim ulang keadaan sekarang, misalnya setelah aksi yang ditolak. */
  resync(seat: number): void { const c = this.seats[seat]?.client; if (c && c !== HOST && this.state) this.send(c, this.startMsg(seat)); }

  /** Tunggu aksi kursi ini; null bila digantikan komputer. */
  action(seat: number): Promise<ActionBody | null> {
    const early = this.inbox; this.inbox = null;
    if (early && early.seq === this.seq && early.seat === seat) return Promise.resolve(early.action);
    return new Promise((done) => { this.waiter = { seat, done }; });
  }
  substitute(seat: number): void { const c = this.seats[seat]?.client; if (!c || c === HOST) return; this.subs.add(c); this.settle(seat, null); if (this.tv) this.tell(); }
  private settle(seat: number, a: ActionBody | null): boolean { const w = this.waiter; if (!w || w.seat !== seat) return false; this.waiter = null; w.done(a); return true; }

  receive(raw: unknown): void {
    const m = raw as ToHost | null;
    if (!m || typeof m !== 'object' || typeof m.from !== 'string' || m.from.length < 8 || m.from.length > 40) return;
    if (m.t === 'hello') { this.hello(m); return; }
    const seat = this.seats.findIndex((s) => s.client === m.from); if (seat < 0) return;
    if (m.t === 'bye') { if (this.state) this.lost(m.from); else { this.seats.splice(seat, 1); this.changed(); } return; }
    this.alive(m.from, seat);
    if (m.t === 'ping') {
      this.send(m.from, { t: 'pong' });
      // Tertinggal di langkah yang sama pada dua kabar berturut-turut berarti ada langkah yang hilang.
      if (!this.state || m.seq === this.seq) this.behind.delete(m.from); else { if (this.behind.get(m.from) === m.seq) this.resync(seat); this.behind.set(m.from, m.seq); }
      return;
    }
    if (m.t === 'lead') { this.order(seat, m.cmd); return; }
    if (m.t === 'sub') { const n = int(m.seat); if (this.tv && this.state && n !== null && this.isAway(n)) this.substitute(n); return; }
    if (m.t === 'shake') { if (m.seq === this.seq) this.onShake(seat, m.on === true); return; }
    if (m.t !== 'act' || m.seq !== this.seq || this.subs.has(m.from)) return;
    const action = cleanAction(m.action); if (!action) { this.resync(seat); return; }
    this.swing = cleanFling(m.swing);
    if (!this.settle(seat, action)) this.inbox = { seq: m.seq, seat, action };
  }
  /** Hanya pemimpin ruang TV yang didengar. Setelah permainan berjalan, ruang tidak bisa diubah. */
  private order(seat: number, c: Lead | null): void {
    if (!this.tv || this.state || seat !== this.lead() || !c || typeof c !== 'object') return;
    if (c.k === 'mode') { if (c.mode === 'klasik' || c.mode === 'cepat') { this.mode = c.mode; this.changed(); } } else if (c.k === 'rule') { if (RULES.includes(c.rule)) { this.rules = { ...this.rules, [c.rule]: c.on === true }; this.changed(); } } else if (c.k === 'ai') this.addComputer(this.names); else if (c.k === 'remove') { const n = int(c.seat); if (n !== null && n !== seat) this.remove(n); }
  }
  private hello(m: Extract<ToHost, { t: 'hello' }>): void {
    const no = (why: string) => this.send(m.from, { t: 'no', why });
    if (m.v !== PROTOCOL) return no('Versi game berbeda. Muat ulang halaman di kedua perangkat.');
    const name = String(m.name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || 'Tamu';
    let seat = this.seats.findIndex((s) => s.client === m.from);
    if (seat < 0 && this.state) {
      // Pemain yang pindah perangkat mengambil lagi kursinya lewat nama yang sama.
      seat = this.seats.findIndex((s, i) => this.isAway(i) && s.name.toLowerCase() === name.toLowerCase());
      if (seat < 0) return no('Permainan sudah berjalan. Untuk kembali ke kursimu, pakai nama yang sama.');
      const old = this.seats[seat]!.client!; this.gone.delete(old); this.subs.delete(old); this.seats[seat]!.client = m.from;
    } else if (seat < 0) {
      if (this.seats.length >= MAX_SEATS) return no('Ruang sudah penuh.');
      const want = int(m.character); this.seats.push({ name: this.freeName(name), character: this.freeCharacter(want !== null && want >= 0 && want < 8 ? want : 0), kind: 'human', client: m.from }); seat = this.seats.length - 1;
    }
    this.gone.delete(m.from); this.subs.delete(m.from); this.seen.set(m.from, this.now());
    if (this.state) this.resync(seat); this.changed();
  }
  private alive(client: string, seat: number): void {
    this.seen.set(client, this.now());
    if (!this.gone.delete(client)) return;
    this.subs.delete(client); this.resync(seat); this.changed();
  }
  private lost(client: string): void { if (this.gone.has(client)) return; this.gone.add(client); this.changed(); }
  /** Dipanggil berkala: tandai yang lama tanpa kabar. Sebelum mulai, kursinya dilepas. */
  tick(): void {
    for (const c of this.clients()) {
      if (this.gone.has(c) || this.now() - (this.seen.get(c) ?? 0) < SILENCE) continue;
      if (this.state) this.lost(c); else { this.seats.splice(this.seats.findIndex((s) => s.client === c), 1); this.changed(); }
    }
  }
  close(): void { for (const c of this.clients()) this.send(c, { t: 'closed' }); }
}

export class Guest {
  seq = 0;
  seat = -1;
  room: RoomView | null = null;
  /** Pembuat ruang terdengar. */
  online = false;
  onRoom: () => void = () => {};
  onLink: (online: boolean) => void = () => {};
  onEnd: (why: string) => void = () => {};
  private queue: Play[] = [];
  private wake: ((m: Play) => void) | null = null;
  private heard = 0;
  private mine: { seq: number; action: ActionBody; swing: Fling | null; at: number } | null = null;

  constructor(readonly id: string, private readonly name: string, private readonly character: number, private readonly send: (m: ToHost) => void, private readonly now: () => number = Date.now) {}

  hello(): void { this.send({ t: 'hello', v: PROTOCOL, from: this.id, name: this.name, character: this.character }); }
  bye(): void { this.send({ t: 'bye', from: this.id }); }
  get waiting(): boolean { return this.queue.length > 0; }
  next(): Promise<Play> { const m = this.queue.shift(); return m ? Promise.resolve(m) : new Promise((r) => { this.wake = r; }); }
  act(action: ActionBody, swing: Fling | null = null): void { this.mine = { seq: this.seq, action, swing, at: this.now() }; this.repeat(); }
  private repeat(): void { const m = this.mine; if (m) this.send({ t: 'act', from: this.id, seq: m.seq, action: m.action, ...(m.swing ? { swing: m.swing } : {}) }); }
  shake(on: boolean): void { this.send({ t: 'shake', from: this.id, seq: this.seq, on }); }
  substitute(seat: number): void { this.send({ t: 'sub', from: this.id, seat }); }
  command(cmd: Lead): void { this.send({ t: 'lead', from: this.id, cmd }); }

  receive(raw: unknown): void {
    const m = raw as ToGuest | null; if (!m || typeof m !== 'object') return;
    this.heard = this.now(); this.link(true);
    switch (m.t) {
      case 'room': this.room = { seats: m.seats, mode: m.mode, rules: m.rules, you: m.you, tv: m.tv, lead: m.lead }; this.seat = m.you; this.onRoom(); return;
      case 'start': this.seat = m.you; this.seq = m.seq; this.mine = null; this.queue = []; this.push(m); return;
      case 'step':
        if (m.seq <= this.seq) return;
        // Ada langkah yang hilang di jalan: minta keadaan utuh.
        if (m.seq !== this.seq + 1) { this.hello(); return; }
        this.seq = m.seq; this.mine = null; this.push(m); return;
      case 'no': this.onEnd(m.why); return;
      case 'closed': this.onEnd('Pembuat ruang menutup permainan.'); return;
      case 'pong': return;
    }
  }
  private push(m: Play): void { const w = this.wake; if (w) { this.wake = null; w(m); } else this.queue.push(m); }
  private link(on: boolean): void { if (this.online !== on) { this.online = on; this.onLink(on); } }
  /** Dipanggil berkala: beri kabar, ulangi aksi yang belum dijawab, dan cari pembuat ruang yang hilang. */
  tick(): void {
    if (this.now() - this.heard > SILENCE) { this.link(false); this.hello(); return; }
    this.send({ t: 'ping', from: this.id, seq: this.seq });
    if (this.mine && this.now() - this.mine.at > 3500) { this.mine.at = this.now(); this.repeat(); }
  }
}
