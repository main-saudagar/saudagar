import * as THREE from 'three';
import { decide } from './ai/ai';
import { audio } from './audio/audio';
import { OLD_SAVE_KEYS, SAVE_KEY } from './config';
import { DEFAULT_RULES, QUICK_ROUNDS } from './engine/board';
import { createGame, reduce } from './engine/engine';
import { actor } from './engine/rules';
import type { ActionBody, GameEvent, GameState, HouseRules, Mode, PlayerSetup } from './engine/types';
import { HOST, type Guest, type Host, type HostSave, type NetSeat } from './net/room';
import { createRoom, joinRoom, newClientId, reopenRoom, type Live } from './net/wire';
import { showHome } from './ui/home';
import { OnlineUI, type Me } from './ui/online';
import { TvUI } from './ui/tv';
import { Director } from './game3d/director';
import { CHARS } from './game3d/theme';
import { tempo, wait } from './game3d/tempo';
import type { World } from './game3d/world';
import type { UI } from './ui/ui';

/** v2: aturan bawaan berubah. Kursi dan mode dari v1 tetap dipakai, pilihan aturannya tidak. */
const SETUP_KEY = 'saudagar.setup.v2';
const OLD_SETUP_KEY = 'saudagar.setup.v1';
/** Permainan jarak jauh yang dibuat di perangkat ini, dan tanda pengenal perangkat sebagai tamu. */
const ROOM_KEY = 'saudagar.room.v1';
const ME_KEY = 'saudagar.me.v1';
/** Ruang papan di layar TV: sisanya untuk kartu pemain di atas dan papan giliran di bawah. */
const TV_BANDS: [number, number] = [-0.82, 0.74];
interface Setup { seats: PlayerSetup[]; mode: Mode; rules: HouseRules }

export class App {
  state: GameState | null = null;
  private run = 0;
  private busy = false;
  private readonly director: Director;
  private setup: Setup;
  private net: Live<Host> | Live<Guest> | null = null;
  private readonly online: OnlineUI;
  /** Percobaan menyambung yang sudah dibatalkan tidak boleh membuka ruang. */
  private dial = 0;
  private lock: WakeLockSentinel | null = null;
  private readonly tv: TvUI;
  /** Kocokan dari HP yang sedang ditampilkan di TV. */
  private rattling = 0;

  constructor(readonly world: World, readonly ui: UI) {
    this.director = new Director(world, ui);
    const now = this.read<Partial<Setup>>(SETUP_KEY); const old = now ?? this.read<Partial<Setup>>(OLD_SETUP_KEY);
    this.setup = { mode: old?.mode ?? 'klasik', rules: { ...DEFAULT_RULES, ...now?.rules }, seats: old?.seats ?? [0, 1, 2, 3].map((c, i) => ({ character: c, name: CHARS[c]!.name, kind: i ? 'ai' : 'human' })) };
    try { for (const k of OLD_SAVE_KEYS) localStorage.removeItem(k); } catch { /* mode privat */ }
    this.online = new OnlineUI(ui);
    ui.onHome = () => this.leave(); ui.onWays = () => this.home();
    this.tv = new TvUI(ui);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.net) void this.awake(); });
    ui.onGrab = (e, done) => this.grab(e, done);
    ui.onAim = (tile) => world.focus(tile, true);
    ui.onWide = () => (world.wide = !world.wide); ui.isWide = () => world.wide; ui.onModel = (tile, cv) => world.showMini(tile, cv);
    world.tray.onHit = () => audio.sfx('dice');
    // Ketukan di mana pun saat animasi berjalan mempercepatnya.
    // Di iPad, sentuhan baru dianggap izin bersuara saat jari diangkat; `pointerdown` saja tidak cukup.
    for (const t of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(t, () => audio.unlock(), { capture: true, passive: true });
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') audio.unlock(); if (this.busy && !(e.target as Element).closest('button')) tempo.hurry(); if (!this.busy && e.target === world.renderer.domElement && world.mode === 'board') ui.tapTile(world.tileAt(e.clientX, e.clientY)); }, true);
    let t = 0; window.addEventListener('resize', () => { clearTimeout(t); t = window.setTimeout(() => { if (document.body.dataset.screen === 'lobby') this.lobby(); }, 120); });
  }
  private read<T>(key: string): T | null { try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null; } catch { return null; } }
  private write(key: string, v: unknown): void { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* penyimpanan penuh atau mode privat */ } }
  /** Permainan TV atau jarak jauh yang dibuat di perangkat ini dan belum selesai. */
  private savedRoom(): HostSave | null { const s = this.read<HostSave>(ROOM_KEY); return s?.state?.version === 4 && s.state.phase.type !== 'gameOver' ? s : null; }
  saved(): GameState | null { const s = this.read<GameState>(SAVE_KEY); return s?.version === 4 && s.phase.type !== 'gameOver' ? s : null; }

  /** Tinggalkan ruang dan papan, lalu kembali ke panggung. */
  private offstage(): void {
    const { world, ui } = this;
    this.hangUp(); this.tv.close(); world.save(null); this.run++; this.busy = false; tempo.calm(); this.state = null; world.mark(null);
    world.closeInsetNow(); world.follow(null); ui.root.classList.remove('inset-open'); world.tray.close(); world.mode = 'show'; ui.clear(); audio.playSong('lobby');
  }
  /** Permainan di satu perangkat kembali ke lobinya; jarak jauh dan TV ke layar pembuka. */
  private leave(): void { if (this.net) this.home(); else this.lobby(); }
  /** Layar pembuka: pilih main di TV, di satu device, atau jarak jauh. */
  home(): void {
    this.offstage(); this.world.show.lobby(CHARS.map((_, i) => i), true);
    const room = this.savedRoom(); const label = (s: GameState | null | undefined) => (s ? `ronde ${s.round}` : null);
    showHome(this.ui, { tv: label(room?.tv ? room.state : null), table: label(this.saved()), remote: label(room?.tv ? null : room?.state) }, (w) => { if (w === 'tv') this.tvMenu(); else if (w === 'remote') this.remote(); else this.lobby(); });
  }
  lobby(): void {
    const { world, ui, setup } = this; this.offstage();
    const save = this.saved();
    world.show.lobby(setup.seats.map((x) => x.character));
    ui.lobby({
      seats: setup.seats, mode: setup.mode, rules: setup.rules, saved: save ? `Ronde ${save.round}, ${save.players.filter((p) => !p.bankrupt).length} pemain` : null,
      place: () => world.show.plates().map((p) => { const a = world.screen(p.at); const b = world.screen(p.at.clone().add(new THREE.Vector3(p.width, 0, 0))); return { x: a.x, y: a.y, w: b.x - a.x }; }),
      changed: () => { this.write(SETUP_KEY, setup); world.show.lobby(setup.seats.map((x) => x.character)); },
      setMode: (m) => { setup.mode = m; }, saveRules: () => this.write(SETUP_KEY, setup), start: () => this.start(), resume: () => { const s = this.saved(); if (s) void this.play(s); },
    });
  }
  start(seed = Math.floor(Math.random() * 2 ** 31)): void { this.write(SETUP_KEY, this.setup); void this.play(createGame(this.setup.seats, this.setup.mode, seed, this.setup.rules)); }

  private enter(s: GameState): void {
    const { ui, world } = this;
    this.state = s; ui.closeModal(); ui.clear(); document.body.dataset.screen = 'board'; world.mode = 'board'; this.mood(s); if (ui.tv) world.save(TV_BANDS); this.director.load(s);
  }
  /** Lagu mendesak di ronde-ronde terakhir, atau saat tinggal berdua. */
  private mood(s: GameState): void {
    const left = s.players.filter((p) => !p.bankrupt).length;
    audio.playSong((s.mode === 'cepat' && s.round >= QUICK_ROUNDS - 2) || (left === 2 && s.players.length > 2) ? 'akhir' : 'main');
  }
  private finish(end: GameState, again: (() => void) | null): void {
    if (end.phase.type !== 'gameOver') return;
    const { world, ui } = this; const { ranking } = end.phase;
    this.busy = false; tempo.calm(); this.world.rest(false); audio.playSong('menang'); audio.sfx('win'); audio.say(`${end.players[ranking[0]!]!.name} menang!`);
    world.show.winner(ranking.map((id) => end.players[id]!.character)); world.mode = 'show'; ui.winner(end, ranking, again, () => this.leave());
    // Layar kemenangan di TV bisa dibiarkan lama; setelah semenit gambarnya diam.
    if (ui.tv) { const run = this.run; window.setTimeout(() => { if (run === this.run && world.mode === 'show') world.rest(true); }, 60_000); }
  }
  /** Putar animasi. Di permainan jarak jauh, tab yang tersembunyi langsung melompat ke hasilnya supaya pemain lain tidak menunggu. */
  private async animate(events: GameEvent[], state: GameState, live: () => boolean): Promise<void> {
    if (!this.net) return this.director.play(events, state, live);
    let on = true; let hide = () => {};
    const hidden = new Promise<true>((r) => { hide = () => { if (document.hidden) r(true); }; document.addEventListener('visibilitychange', hide); hide(); });
    const skipped = document.hidden || (await Promise.race([this.director.play(events, state, () => on && live()).then(() => false), hidden]));
    document.removeEventListener('visibilitychange', hide);
    if (!skipped || !live()) return;
    on = false; this.world.closeInsetNow(); this.ui.root.classList.remove('inset-open'); this.world.tray.close(); this.ui.clear(); this.director.load(state);
  }

  async play(s: GameState, room: Host | null = null): Promise<void> {
    const run = ++this.run; const live = () => run === this.run;
    const { ui, world } = this; const tv = room?.tv ?? false;
    ui.mine = (p) => !room || room.isLocal(p); ui.remote = room !== null && !tv;
    const save = (x: GameState) => (room ? this.write(ROOM_KEY, room.save()) : this.write(SAVE_KEY, x));
    this.enter(s); save(s);
    while (live()) {
      const now: GameState = this.state!; const p = actor(now);
      if (p === null) break;
      let action: ActionBody;
      this.busy = false; tempo.calm();
      if (room && now.players[p]!.kind === 'human' && !room.isLocal(p) && !room.isSub(p)) {
        const paint = () => { if (!live()) return; if (tv) ui.watch(now, p, room.isAway(p)); else ui.waiting(now, p, room.isAway(p), () => room.substitute(p)); };
        room.onChange = paint; paint();
        if (tv) { world.rest(true); room.onShake = (seat, on) => { if (live() && seat === p && now.phase.type === 'preRoll') this.rattle(on); }; }
        const sent = await room.action(p); room.onChange = () => {}; room.onShake = () => {}; if (!live()) return; ui.settle(false);
        if (tv) { world.rest(false); clearInterval(this.rattling); if (sent?.type === 'ROLL') this.director.swing = room.swing; else if (world.tray.held) world.tray.close(); }
        action = sent ?? decide(now);
      } else if (now.players[p]!.kind === 'human' && !room?.isSub(p)) {
        action = await ui.ask(now, p); if (!live()) return; ui.settle(action.type === 'BUILD');
      } else { this.busy = true; await wait(now.phase.type === 'buy' ? 0.3 : 0.1); if (!live()) return; action = decide(now); }
      let next: ReturnType<typeof reduce>;
      try { next = reduce(now, { ...action, player: p }); } catch (e) {
        // Aksi dari perangkat lain bisa tidak sah; kirim ulang keadaan dan tunggu lagi.
        if (room && !room.isLocal(p) && !room.isSub(p)) { room.resync(p); continue; }
        throw e;
      }
      const { state, events } = next;
      this.state = state; if (!tv) room?.step(state, events); save(state); this.busy = true;
      await this.animate(events, state, live); if (!live()) return;
      // Di mode TV, HP baru diberi tahu setelah tontonannya selesai, supaya hasilnya tidak bocor lebih dulu.
      if (tv) { room!.step(state, []); save(state); }
      this.mood(state);
    }
    if (!live() || this.state?.phase.type !== 'gameOver') return;
    if (room) this.write(ROOM_KEY, null);
    this.finish(this.state, room ? () => this.begin(room) : () => this.start());
  }

  /** Pemain mengocok dadu di HP: nampan di TV ikut terangkat. Berhenti sendiri bila kabar dari HP terputus. */
  private rattle(on: boolean): void {
    const { tray, camera } = this.world; clearInterval(this.rattling);
    if (!on) { if (tray.held) tray.close(); this.world.rest(true); return; }
    this.world.rest(false); void tray.open(camera); tray.hand.set(0, 0, 0.3); tray.shake(true);
    const until = performance.now() + 12_000; this.rattling = window.setInterval(() => { if (performance.now() > until) this.rattle(false); else audio.sfx('dice'); }, 110);
  }

  // ── TV dan HP ────────────────────────────────────────
  tvMenu(): void {
    const s = this.savedRoom(); const saved = s?.tv ? s : null;
    const back = () => this.tvMenu();
    this.online.tv(saved && `Ronde ${saved.state.round}, ${saved.seats.map((x) => x.name).join(', ')}`, {
      open: () => { void this.connect('Menyiapkan layar TV…', '', () => createRoom([], this.setup.mode, { ...this.setup.rules }, true), back).then((n) => { if (n) this.tvWait(n); }); },
      resume: () => { if (saved) void this.connect('Membuka lagi permainan TV…', '', () => reopenRoom(saved), back).then((n) => { if (n) { this.tvOpen(n); void this.play(saved.state, n.room); } }); },
    });
  }
  private tvOpen(n: Live<Host>): void {
    const { room } = n; room.names = CHARS.map((c) => c.name);
    this.tv.open(n.code, () => this.home()); this.world.save(TV_BANDS);
  }
  /** Ruang tunggu di TV: kode QR besar dan daftar pemain yang sudah masuk. */
  private tvWait(n: Live<Host>): void {
    const { room } = n; const { world, ui } = this; this.run++; this.tvOpen(n); ui.closeModal(); ui.clear(); document.body.dataset.screen = 'tv'; world.show.lobby([]);
    const paint = this.tv.wait(n.code, () => room.view(-1), () => { if (room.seats.length > 1) this.begin(room); }); let count = 0;
    room.onChange = () => { if (room.seats.length > count) audio.sfx('join'); count = room.seats.length; paint(); }; world.rest(true);
  }

  // ── Jarak jauh ───────────────────────────────────────
  private me(): Me & { id: string } {
    const m = this.read<Partial<Me & { id: string }>>(ME_KEY); const c = Number.isInteger(m?.character) && m!.character! >= 0 && m!.character! < CHARS.length ? m!.character! : 0;
    const me = { id: m?.id ?? newClientId(), name: m?.name ?? CHARS[c]!.name, character: c }; this.write(ME_KEY, me); return me;
  }
  private hangUp(): void { this.dial++; this.net?.close(); this.net = null; this.ui.remote = false; this.ui.mine = () => true; this.ui.link(null); void this.lock?.release().catch(() => {}); this.lock = null; }
  /** Jaga layar tetap menyala: perangkat yang tidur memutus ruang. */
  private async awake(): Promise<void> { try { this.lock = (await navigator.wakeLock?.request('screen')) ?? null; } catch { /* tidak didukung */ } }
  /** Sambungkan dengan layar tunggu; hasil yang sudah dibatalkan ditutup lagi. */
  private async connect<T extends Live<Host> | Live<Guest>>(text: string, code: string, make: () => Promise<T>, back: () => void = () => this.remote(code)): Promise<T | null> {
    this.hangUp(); const dial = this.dial; this.online.busy(text, () => { this.dial++; back(); });
    try { const n = await make(); if (dial !== this.dial) { n.close(); return null; } this.net = n; void this.awake(); return n; } catch (e) {
      console.warn(e); if (dial === this.dial) { back(); this.online.warn('Tidak bisa tersambung. Periksa internet, lalu coba lagi.'); } return null;
    }
  }
  /** Buka dialog main jarak jauh, dengan `code` dari tautan undangan bila ada. */
  remote(code = ''): void {
    const me = this.me(); const s = this.savedRoom(); const saved = s?.tv ? null : s;
    const keep = (m: Me) => this.write(ME_KEY, { ...me, ...m });
    this.online.menu(me, {
      code, saved: saved && `${saved.code}, ronde ${saved.state.round}`,
      create: (m) => { keep(m); void this.openRoom(m); }, join: (m, c) => { keep(m); void this.join(c, me.id, m); },
      resume: () => { if (saved) void this.connect('Membuka lagi ruangmu…', code, () => reopenRoom(saved)).then((n) => { if (n) void this.play(saved.state, n.room); }); },
    });
  }
  private async openRoom(me: Me): Promise<void> {
    const seats: NetSeat[] = [{ ...me, kind: 'human', client: HOST }];
    const n = await this.connect('Membuat ruang…', '', () => createRoom(seats, this.setup.mode, { ...this.setup.rules })); if (!n) return;
    const { room } = n; let count = room.seats.length;
    const paint = this.online.host(n.code, () => room.view(0), {
      mode: (m) => { room.mode = m; room.changed(); }, ai: () => room.addComputer(CHARS.map((c) => c.name)), remove: (i) => room.remove(i),
      start: () => this.begin(room), cancel: () => { this.hangUp(); this.ui.closeModal(); },
    });
    room.onChange = () => { if (room.seats.length > count) audio.sfx('join'); count = room.seats.length; paint(); };
  }
  private begin(room: Host): void {
    room.onChange = () => {}; const setup = room.seats.map(({ name, character, kind }): PlayerSetup => ({ name, character, kind }));
    const s = createGame(setup, room.mode, crypto.getRandomValues(new Int32Array(1))[0]!, room.rules); room.start(s); void this.play(s, room);
  }
  private async join(code: string, id: string, me: Me): Promise<void> {
    const n = await this.connect('Masuk ke ruang…', code, () => joinRoom(code, id, me.name, me.character)); if (!n) return;
    const { room } = n; const { ui } = this; const t0 = performance.now();
    const paint = this.online.guest(code, () => room.room, () => { this.hangUp(); ui.closeModal(); });
    // Ruang TV dimainkan lewat halaman HP yang ringan.
    room.onRoom = () => { if (room.room?.tv) { this.hangUp(); location.search = `?hp=${code}`; return; } paint(); };
    room.onLink = (on) => { if (this.state) ui.link(on ? null : 'Sambungan ke pembuat ruang terputus. Menyambung lagi…'); };
    room.onEnd = (why) => { this.run++; this.hangUp(); this.online.ended(why, () => { ui.closeModal(); this.home(); }); };
    const lost = window.setInterval(() => { if (this.net !== n || room.room) { clearInterval(lost); return; } if (performance.now() - t0 > 15_000) { clearInterval(lost); this.hangUp(); this.remote(code); this.online.warn(`Ruang ${code} tidak ditemukan. Periksa kodenya, dan pastikan pembuat ruang masih membukanya.`); } }, 1000);
    await this.follow(room);
  }
  /** Tamu: putar langkah dari pembuat ruang, dan kirim pilihan saat gilirannya. */
  private async follow(room: Guest): Promise<void> {
    const run = ++this.run; const live = () => run === this.run; const { ui } = this; let building = false;
    for (;;) {
      const m = await room.next(); if (!live()) return;
      if (m.t === 'start') { ui.remote = true; ui.mine = (p) => p === room.seat; this.enter(m.state); } else { ui.settle(building); this.state = m.state; this.busy = true; await this.animate(m.events, m.state, live); if (!live()) return; this.mood(m.state); }
      building = false; if (room.waiting) continue;
      this.busy = false; tempo.calm(); const now: GameState = m.state; const p = actor(now);
      if (p === null) { this.finish(now, null); continue; }
      if (!ui.mine(p)) { if (now.players[p]!.kind === 'human') ui.waiting(now, p, false, null); continue; }
      void ui.ask(now, p).then((a) => { if (!live() || this.state !== now) return; building = a.type === 'BUILD'; ui.settle(building); this.busy = true; room.act(a); });
    }
  }

  /** Tahan untuk mengocok, lepas untuk melempar. */
  private grab(e: PointerEvent, done: () => void): void {
    const { tray, camera } = this.world; const id = e.pointerId; void tray.open(camera); tray.shake(true); tray.hand.set(0, 0, 0.4);
    let last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; let v = { x: 0, z: 0 }; let sound = 0; const x0 = e.clientX; const y0 = e.clientY; const k = 7 / window.innerHeight;
    const lim = (n: number) => Math.max(-1.1, Math.min(1.1, n));
    const move = (m: PointerEvent) => { if (m.pointerId !== id) return; const dt = Math.max(8, m.timeStamp - last.t) / 1000; v = { x: v.x * 0.5 + ((m.clientX - last.x) * k * 0.5) / dt, z: v.z * 0.5 + ((m.clientY - last.y) * k * 0.5) / dt }; last = { x: m.clientX, y: m.clientY, t: m.timeStamp }; tray.hand.set(lim((m.clientX - x0) * k), 0, lim(0.4 + (m.clientY - y0) * k)); };
    sound = window.setInterval(() => audio.sfx('dice'), 110);
    const up = (m: PointerEvent) => { if (m.pointerId !== id) return; clearInterval(sound); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (m.timeStamp - last.t > 120) v = { x: 0, z: 0 }; this.director.swing = Math.hypot(v.x, v.z) > 1 ? v : null; setTimeout(done, Math.max(0, 260 - (m.timeStamp - e.timeStamp))); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
}
