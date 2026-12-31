/** HP sebagai pengendali di mode TV: masuk ke ruang, menjawab saat giliran, dan melihat aset. Tidak ada gambar 3D. */
import { audio } from '../audio/audio';
import { actor } from '../engine/rules';
import type { ActionBody, GameState } from '../engine/types';
import type { Fling, Guest } from '../net/room';
import { cleanCode, joinRoom, newClientId, validCode, type Live } from '../net/wire';
import { CHARS } from '../game3d/theme';
import { Shaker } from './shaker';
import { PhoneUI, type Me } from './ui';

const ME_KEY = 'saudagar.me.v1';
/** Ruang terakhir, supaya HP yang memuat ulang halamannya langsung kembali ke kursinya. */
const LAST_KEY = 'saudagar.hp.v1';
const KEEP = 6 * 3600_000;
type Motion = typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
const read = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
const write = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* mode privat */ } };

class Phone {
  state: GameState | null = null;
  private live: Live<Guest> | null = null;
  private dial = 0;
  private swing: Fling | null = null;
  private lock: WakeLockSentinel | null = null;
  private readonly shaker = new Shaker();
  /** Terisi hanya saat dadu boleh dikocok dengan gerakan. */
  private shakeable: ((swing: Fling) => void) | null = null;
  private moving = false;
  private code: string;

  constructor(private readonly ui: PhoneUI) {
    audio.lite = true; this.code = cleanCode(new URLSearchParams(location.search).get('hp') ?? '');
    for (const t of ['pointerup', 'touchend', 'click']) window.addEventListener(t, () => audio.unlock(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.live) { void this.awake(); this.live.room.tick(); } });
    ui.onGrab = (e, done) => this.grab(e, done); ui.onLeave = () => { write(LAST_KEY, null); this.hangUp(); this.form(); };
    // iPhone meminta izin sensor lewat sentuhan; perangkat lain langsung boleh.
    if ('DeviceMotionEvent' in window) { if ((DeviceMotionEvent as Motion).requestPermission) ui.onMotion = () => void this.motion(); else this.listen(); }
  }
  private me(): Me & { id: string } {
    const m = read<Partial<Me & { id: string }>>(ME_KEY); const c = Number.isInteger(m?.character) && m!.character! >= 0 && m!.character! < CHARS.length ? m!.character! : 0;
    const me = { id: m?.id ?? newClientId(), name: m?.name ?? CHARS[c]!.name, character: c }; write(ME_KEY, me); return me;
  }
  start(): void {
    const last = read<{ code: string; at: number }>(LAST_KEY);
    if (last && last.code === this.code && Date.now() - last.at < KEEP) void this.enter(this.me()); else this.form();
  }
  private form(problem = ''): void {
    const me = this.me();
    this.ui.join({ name: me.name, character: me.character }, this.code, (m, raw) => {
      const code = cleanCode(raw); if (!validCode(code)) { this.ui.problem('Kode terdiri dari 7 huruf atau angka. Lihat lagi di TV.'); return; }
      this.code = code; write(ME_KEY, { id: me.id, ...m });
      // Izin sensor dan layar penuh hanya boleh diminta langsung dari sentuhan.
      if (this.ui.onMotion) void this.motion();
      if (matchMedia('(pointer: coarse)').matches) void document.documentElement.requestFullscreen?.().then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => { /* iPhone: tampilan diputar lewat CSS */ });
      void this.enter({ id: me.id, ...m });
    });
    this.ui.problem(problem);
  }
  private hangUp(): void { this.dial++; this.live?.close(); this.live = null; this.state = null; this.at = -1; this.asked = false; this.shakeable = null; this.ui.link(null); this.ui.closeModal(); void this.lock?.release().catch(() => {}); this.lock = null; }
  private async awake(): Promise<void> { try { this.lock = (await navigator.wakeLock?.request('screen')) ?? null; } catch { /* tidak didukung */ } }

  private async enter(me: Me & { id: string }): Promise<void> {
    this.hangUp(); const dial = this.dial; const { ui, code } = this; const stop = (why: string) => { this.hangUp(); this.form(why); };
    ui.busy('Masuk ke ruang…', () => stop('')); let n: Live<Guest>;
    try { n = await joinRoom(code, me.id, me.name, me.character); } catch (e) { console.warn(e); if (dial === this.dial) stop('Tidak bisa tersambung. Periksa internet, lalu coba lagi.'); return; }
    if (dial !== this.dial) { n.close(); return; }
    this.live = n; void this.awake(); const { room } = n;
    room.onRoom = () => {
      const v = room.room!;
      // Kode ruang jarak jauh biasa butuh papan 3D di perangkat ini.
      if (!v.tv) { this.hangUp(); location.search = `?room=${code}`; return; }
      write(LAST_KEY, { code, at: Date.now() });
      if (this.state) this.paint(); else ui.room(v, { lead: (c) => room.command(c), leave: () => ui.onLeave() });
    };
    room.onLink = (on) => ui.link(on ? null : 'Sambungan ke TV terputus. Menyambung lagi…');
    room.onEnd = (why) => { write(LAST_KEY, null); stop(why.replace('Pembuat ruang menutup permainan.', 'Layar TV ditutup.')); };
    window.setTimeout(() => { if (this.live === n && !room.room) stop(`Ruang ${code} tidak ditemukan. Cocokkan kodenya dengan yang tampil di TV.`); }, 15_000);
    await this.follow(room, () => this.live === n);
  }
  private async follow(room: Guest, live: () => boolean): Promise<void> {
    for (;;) {
      const m = await room.next(); if (!live()) return;
      // Keadaan yang sama dikirim ulang saat sambungan sempat tertinggal. Pertanyaan dan kocokan yang sedang berjalan jangan diputus.
      if (m.seq === this.at && this.asked) continue;
      this.at = m.seq;
      this.shakeable = null; this.ui.holding(false); if (m.t === 'start') this.ui.closeModal();
      if (room.waiting) continue;
      const before = this.state && actor(this.state); this.state = m.state; this.asked = false; this.paint(before !== room.seat);
    }
  }
  private asked = false;
  /** Nomor langkah yang terakhir ditampilkan. */
  private at = -1;
  private room(): Guest { return this.live!.room; }

  /** Gambar ulang dari keadaan terbaru. Pertanyaan yang sudah tampil tidak dibuat dua kali. */
  private paint(fresh = false): void {
    const s = this.state!; const room = this.room(); const { ui } = this; const p = actor(s); const mine = p === room.seat && !room.room?.seats[room.seat]?.sub;
    if (mine && this.asked) return;
    if (!mine) ui.settle(ui.managing && p !== room.seat);
    ui.status(s, room.seat);
    if (p === null) { const win = s.phase.type === 'gameOver' ? s.phase.winner : 0; ui.idle(s, `${s.players[win]!.name} menang!`, 'Untuk bermain lagi, tekan Main lagi di iPad.', win, null); return; }
    if (!mine) {
      const x = s.players[p]!; const seat = room.room?.seats[p]; const away = seat?.away && !seat.sub && x.kind === 'human';
      ui.idle(s, `Giliran ${x.name}`, away ? `HP ${x.name} terputus.` : 'Lihat TV', p, away ? { label: 'Biarkan komputer main', go: () => room.substitute(p) } : null); return;
    }
    if (fresh) ui.settle(false);
    this.asked = true; ui.idle(s, '', '', null);
    if (fresh) { audio.turn(s.players[p]!.character, true); navigator.vibrate?.([90, 60, 90]); }
    // Di penjara ada pilihan lain, jadi kocokan tak sengaja tidak boleh memutuskannya.
    if (s.phase.type === 'preRoll' && !s.players[p]!.inJail) { this.shaker.reset(); this.shakeable = (swing) => { this.swing = swing; this.answer(s, { type: 'ROLL' }); }; }
    void ui.ask(s, p).then((a) => this.answer(s, a));
  }
  private answer(s: GameState, a: ActionBody): void {
    if (this.state !== s || !this.live || !this.asked) return; this.asked = false; this.shakeable = null;
    const { ui } = this; const room = this.room(); ui.settle(a.type === 'BUILD' && s.rules.fullGroup); ui.holding(false);
    ui.idle(s, a.type === 'ROLL' || a.type === 'ROLL_ORDER' ? 'Dadu dilempar!' : 'Pilihan terkirim', 'Lihat TV', room.seat);
    room.act(a, a.type === 'ROLL' ? this.swing : null); this.swing = null;
  }

  // ── Mengocok dadu ────────────────────────────────────
  /** Tahan tombol untuk mengocok, lepas untuk melempar. Arah usapan ikut dikirim ke TV. */
  private grab(e: PointerEvent, done: () => void): void {
    const id = e.pointerId; const room = this.room(); this.shakeable = null; room.shake(true); this.ui.holding(true); navigator.vibrate?.(30);
    const from = { x: e.clientX, y: e.clientY, t: e.timeStamp }; const buzz = window.setInterval(() => { audio.sfx('dice'); navigator.vibrate?.(18); }, 170);
    const up = (m: PointerEvent) => {
      if (m.pointerId !== id) return; clearInterval(buzz); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      const dt = Math.max(80, m.timeStamp - from.t) / 1000; const v = { x: ((m.clientX - from.x) / innerHeight) * 6 / dt, z: ((m.clientY - from.y) / innerHeight) * 6 / dt };
      this.swing = Math.hypot(v.x, v.z) > 1 ? v : null; setTimeout(done, Math.max(0, 260 - (m.timeStamp - from.t)));
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  private async motion(): Promise<void> {
    try { if ((await (DeviceMotionEvent as Motion).requestPermission!()) !== 'granted') return; } catch { return; }
    this.ui.onMotion = null; this.listen();
  }
  private listen(): void {
    if (this.moving) return; this.moving = true;
    window.addEventListener('devicemotion', (e) => {
      if (!this.shakeable || !this.live || document.hidden || (!this.shaker.shaking && !this.ui.clearForDice)) return;
      const a = e.acceleration; const g = e.accelerationIncludingGravity;
      const force = a?.x != null ? Math.hypot(a.x, a.y ?? 0, a.z ?? 0) : g?.x != null ? Math.abs(Math.hypot(g.x, g.y ?? 0, g.z ?? 0) - 9.81) : 0;
      const what = this.shaker.feed(force, performance.now());
      if (what === 'start') { this.room().shake(true); this.ui.holding(true, true); navigator.vibrate?.(30); audio.sfx('dice'); } else if (what === 'stop') this.shakeable(this.shaker.reset());
    });
  }
}

export async function boot(): Promise<void> {
  const phone = new Phone(new PhoneUI()); phone.start(); document.getElementById('loading')!.remove();
  // Pegangan untuk test end-to-end.
  Object.assign(window, { __phone: phone });
}
