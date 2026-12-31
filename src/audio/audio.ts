/** Musik dan efek disintesis sendiri lewat Web Audio; suara penyebut giliran memakai suara Indonesia bawaan perangkat. Baru hidup setelah sentuhan pertama. */
import { CHORDS, SONGS, note, type SongName } from './songs';

export type Sfx = 'click' | 'dice' | 'step' | 'coin' | 'pay' | 'buy' | 'build' | 'hotel' | 'card' | 'siren' | 'jail' | 'free' | 'stay' | 'sad' | 'bankrupt' | 'debt' | 'complete' | 'win' | 'whoosh' | 'round' | 'travel' | 'offer' | 'yes' | 'no' | 'double' | 'rent' | 'join';
export interface SoundPrefs { music: boolean; sfx: boolean; voice: boolean }
const KEY = 'saudagar.sound.v1';
const MUTE_KEY = 'saudagar.voicecut.v1';
const MUSIC = 0.5;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

function load(): SoundPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<SoundPrefs> | null;
    const on = localStorage.getItem('saudagar.muted') !== '1';
    return { music: p?.music ?? on, sfx: p?.sfx ?? on, voice: p?.voice ?? on };
  } catch { return { music: true, sfx: true, voice: true }; }
}

class AudioKit {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private hall!: GainNode;
  private noise!: AudioBuffer;
  private song: SongName | null = null;
  private beat = 0;
  private next = 0;
  /** Perangkat ini menghentikan musik saat berbicara, jadi ucapan dilewati. */
  private mute = false;
  /** Mode HP: tanpa musik, dan mesin suara tidur di antara bunyi supaya baterai awet. */
  lite = false;
  private nap = 0;
  readonly prefs = load();
  get muted(): boolean { return !this.prefs.music && !this.prefs.sfx && !this.prefs.voice; }

  unlock(): void {
    if (this.ctx && this.lite) return;
    if (this.ctx) { if (this.ctx.state !== 'running') void (this.ctx as AudioContext).resume(); return; }
    if (!('AudioContext' in window)) return;
    // iPad dan iPhone: tanpa ini, mode hening ikut membisukan game.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession; if (session) session.type = 'playback';
    const c = new AudioContext(); this.wire(c);
    if (this.lite) { this.rouse(); return; }
    this.next = c.currentTime + 0.1;
    window.setInterval(() => this.schedule(), 60);
    document.addEventListener('visibilitychange', () => { void (document.hidden ? c.suspend() : c.resume()); });
    // Musik tidak boleh berhenti: bila sistem menyelanya, lanjutkan. Bila ucapan penyebabnya, ucapan tidak dipakai lagi.
    try { this.mute = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* mode privat */ }
    c.addEventListener('statechange', () => {
      if (c.state === 'running' || document.hidden) return;
      if ('speechSynthesis' in window && speechSynthesis.speaking) { this.setMute(true); speechSynthesis.cancel(); }
      const again = () => { if (c.state !== 'running' && !document.hidden) void c.resume().catch(() => {}); };
      again(); window.setTimeout(again, 250);
    });
    // Safari hanya mengizinkan suara ucapan bila yang pertama lahir dari sentuhan.
    if (this.prefs.voice && !this.mute && 'speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
  }
  /** Bangunkan mesin suara sebentar untuk satu bunyi. */
  private rouse(): void {
    if (!this.lite) return; const c = this.ctx as AudioContext;
    clearTimeout(this.nap); void c.resume().catch(() => {}); this.nap = window.setTimeout(() => void c.suspend().catch(() => {}), 2500);
  }
  private setMute(on: boolean): void { this.mute = on; try { if (on) localStorage.setItem(MUTE_KEY, '1'); else localStorage.removeItem(MUTE_KEY); } catch { /* mode privat */ } }
  private wire(c: BaseAudioContext): void {
    this.ctx = c;
    this.master = c.createGain(); this.master.gain.value = 0.8;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = this.prefs.music ? MUSIC : 0; this.music.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Gema ruangan pendek supaya nada tidak terdengar kering.
    const len = Math.floor(c.sampleRate * 1.3); const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    const verb = c.createConvolver(); verb.buffer = ir; this.hall = c.createGain(); this.hall.gain.value = 0.3; this.hall.connect(verb).connect(this.music);
  }
  set(k: keyof SoundPrefs, on: boolean): void {
    this.prefs[k] = on;
    try { localStorage.setItem(KEY, JSON.stringify(this.prefs)); } catch { /* mode privat */ }
    if (k === 'music' && this.ctx) this.music.gain.setTargetAtTime(on ? MUSIC : 0, this.ctx.currentTime, 0.05);
    if (k === 'voice' && on) this.setMute(false);
    if (k === 'voice' && !on && 'speechSynthesis' in window) speechSynthesis.cancel();
  }
  playSong(s: SongName | null): void { if (this.song !== s) { this.song = s; this.beat = 0; } }

  // ── Ucapan ───────────────────────────────────────────
  private voice(): SpeechSynthesisVoice | null {
    if (!('speechSynthesis' in window)) return null;
    const all = speechSynthesis.getVoices().filter((v) => /^(id|in)([-_]|$)/i.test(v.lang));
    return all.find((v) => v.localService) ?? all[0] ?? null;
  }
  get hasVoice(): boolean { return this.voice() !== null; }
  /** Ucapkan kalimat; yang lama dihentikan. Diam bila perangkat tidak punya suara Indonesia, karena suara asing salah membacanya. */
  say(text: string): void {
    const v = this.prefs.voice && !this.mute && this.ctx ? this.voice() : null; if (!v) return;
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 1.08; u.pitch = 1.05;
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  // ── Bunyi dasar ──────────────────────────────────────
  private tone(f: number, at: number, len: number, vol: number, type: OscillatorType = 'sine', to: AudioNode = this.master, slide = f, attack = 0.006): void {
    const c = this.ctx!; const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, at); if (slide !== f) o.frequency.exponentialRampToValueAtTime(slide, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(to); o.start(at); o.stop(at + len + 0.02);
  }
  private hiss(at: number, len: number, vol: number, freq: number, q = 1, to: AudioNode = this.master, type: BiquadFilterType = 'bandpass', slide = freq): void {
    const c = this.ctx!; const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, at); if (slide !== freq) f.frequency.exponentialRampToValueAtTime(slide, at + len); f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f).connect(g).connect(to); s.start(at, Math.random() * 0.4, len + 0.02);
  }
  /** Bilah logam mirip gamelan: nada dasar dan dua parsial tak harmonis. */
  private bell(n: number, at: number, vol: number, len = 0.9, to: AudioNode = this.master): void { const f = hz(n); this.tone(f, at, len, vol, 'sine', to); this.tone(f * 2.76, at, len * 0.35, vol * 0.3, 'sine', to); this.tone(f * 5.4, at, len * 0.12, vol * 0.15, 'sine', to); }
  /** Suling: nada lembut dengan getaran dan sedikit napas. */
  private flute(n: number, at: number, len: number, vol: number, to: AudioNode): void {
    const c = this.ctx!; const f = hz(n); const o = c.createOscillator(); const g = c.createGain(); const v = c.createOscillator(); const d = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.985, at); o.frequency.linearRampToValueAtTime(f, at + 0.05); v.frequency.value = 5.4; d.gain.setValueAtTime(0, at); d.gain.linearRampToValueAtTime(f * 0.009, at + 0.28);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.045); g.gain.setValueAtTime(vol * 0.85, at + len * 0.65); g.gain.linearRampToValueAtTime(0, at + len);
    v.connect(d).connect(o.frequency); o.connect(g).connect(to); for (const x of [o, v]) { x.start(at); x.stop(at + len + 0.02); }
    this.hiss(at, 0.08, vol * 0.35, f * 2, 3, to);
  }
  private pluck(n: number, at: number, vol: number, to: AudioNode, len = 0.32): void { const f = hz(n); this.tone(f, at, len, vol, 'triangle', to); this.tone(f * 2, at, len * 0.4, vol * 0.35, 'sine', to); }

  /** Dua nada pembuka giliran; setiap tokoh punya tinggi nada sendiri. */
  turn(character: number, mine: boolean): void {
    if (!this.ctx || !this.prefs.sfx) return; this.rouse();
    const t = this.ctx.currentTime; const n = 67 + [0, 2, 4, 5, 7, 9, 11, 12][character % 8]!;
    this.bell(n, t, mine ? 0.2 : 0.1, 0.5); this.bell(n + 7, t + 0.13, mine ? 0.2 : 0.1, 0.8); if (mine) this.bell(n + 12, t + 0.26, 0.2, 1.1);
  }
  sfx(name: Sfx): void {
    if (!this.ctx || !this.prefs.sfx) return; this.rouse();
    const t = this.ctx.currentTime; const m = this.master;
    const run = (notes: number[], gap: number, vol: number, len: number) => notes.forEach((n, i) => this.bell(n, t + i * gap, vol, len));
    switch (name) {
      case 'click': this.tone(620, t, 0.07, 0.16, 'triangle', m, 880); break;
      case 'dice': this.hiss(t, 0.05, 0.4, 1800 + Math.random() * 900, 2); this.tone(240 + Math.random() * 90, t, 0.06, 0.25, 'triangle'); break;
      case 'double': run([79, 79, 86], 0.08, 0.16, 0.5); break;
      case 'step': this.tone(330 + Math.random() * 40, t, 0.08, 0.2, 'triangle', m, 190); this.hiss(t, 0.03, 0.09, 900); break;
      case 'coin': run([84, 89], 0.06, 0.11, 0.35); break;
      case 'pay': run([86, 82, 79], 0.06, 0.1, 0.3); break;
      case 'rent': this.tone(98, t, 0.5, 0.4, 'triangle', m, 49); this.hiss(t, 0.3, 0.25, 600); run([70, 66, 63], 0.14, 0.14, 0.6); break;
      case 'buy': run([72, 76, 79, 84], 0.07, 0.17, 0.6); this.hiss(t, 0.09, 0.3, 3000); this.hiss(t + 0.3, 0.25, 0.12, 6000, 2); break;
      case 'build': for (const d of [0, 0.16, 0.32]) { this.tone(190, t + d, 0.09, 0.32, 'square', m, 90); this.hiss(t + d, 0.05, 0.3, 2400, 3); } this.bell(81, t + 0.5, 0.15); break;
      case 'hotel': for (const d of [0, 0.12, 0.24, 0.36]) { this.tone(170, t + d, 0.09, 0.3, 'square', m, 80); this.hiss(t + d, 0.05, 0.3, 2400, 3); } [72, 76, 79, 84, 88].forEach((n, i) => this.bell(n, t + 0.5 + i * 0.08, 0.17, 1)); break;
      case 'card': this.hiss(t, 0.2, 0.25, 2600, 0.7); [74, 81].forEach((n, i) => this.bell(n, t + 0.14 + i * 0.09, 0.13, 0.5)); break;
      case 'siren': for (let i = 0; i < 4; i++) this.tone(i % 2 ? 620 : 880, t + i * 0.24, 0.24, 0.13, 'sawtooth', m, i % 2 ? 880 : 620); break;
      case 'jail': this.tone(110, t, 0.35, 0.45, 'square', m, 60); this.hiss(t, 0.12, 0.45, 1500, 1); for (const f of [523, 811, 1307]) this.tone(f, t, 0.7, 0.07); break;
      case 'stay': this.tone(196, t, 0.22, 0.2, 'triangle', m, 165); this.tone(147, t + 0.22, 0.35, 0.2, 'triangle', m, 123); break;
      case 'free': this.hiss(t, 0.3, 0.16, 900, 2, m, 'bandpass', 3200); [67, 72, 76, 84].forEach((n, i) => this.bell(n, t + 0.15 + i * 0.08, 0.15, 0.6)); break;
      case 'sad': [67, 65, 62, 58].forEach((n, i) => this.tone(hz(n), t + i * 0.19, 0.3, 0.16, 'triangle')); break;
      case 'bankrupt': [64, 63, 62, 57].forEach((n, i) => { const len = i === 3 ? 1 : 0.32; this.tone(hz(n - 12), t + i * 0.3, len, 0.17, 'sawtooth', m, hz(n - (i === 3 ? 17 : 12.5))); }); break;
      case 'debt': for (const d of [0, 0.22]) { this.tone(392, t + d, 0.16, 0.13, 'square'); this.tone(370, t + d, 0.16, 0.13, 'square'); } break;
      case 'complete': run([67, 72, 76, 79, 84, 88], 0.09, 0.17, 0.9); break;
      case 'win': [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((n, i) => { this.bell(n + 12, t + i * 0.15, 0.17, 1); this.tone(hz(n), t + i * 0.15, 0.3, 0.13, 'triangle'); }); break;
      case 'whoosh': this.hiss(t, 0.28, 0.22, 900, 0.6); break;
      case 'round': this.tone(98, t, 2.2, 0.26); this.tone(147, t, 1.6, 0.12); this.tone(271, t, 1.1, 0.06); break;
      case 'travel': this.hiss(t, 1, 0.2, 400, 0.8, m, 'bandpass', 2600); run([72, 79, 84], 0.12, 0.12, 0.8); break;
      case 'offer': run([76, 81], 0.12, 0.15, 0.6); break;
      case 'yes': run([72, 79], 0.09, 0.15, 0.5); break;
      case 'no': this.tone(196, t, 0.2, 0.16, 'square', m, 147); break;
      case 'join': run([76, 79, 83], 0.07, 0.14, 0.5); break;
    }
  }

  // ── Musik ────────────────────────────────────────────
  private schedule(): void {
    const c = this.ctx!;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    // Cadangan 0,6 detik supaya musik tidak terputus saat gambar tersendat.
    while (this.next < c.currentTime + 0.6) this.next = this.advance(this.next);
  }
  /** Mainkan satu seperdelapan ketuk; kembalikan saat berikutnya. */
  private advance(t: number): number {
    if (!this.song) return t + 0.1;
    const s = SONGS[this.song]; const eighth = 30 / s.bpm;
    if (this.prefs.music) this.play8(t + (this.beat % 2 ? eighth * s.swing : 0), this.beat, eighth);
    this.beat++; return t + eighth;
  }
  private play8(t: number, b: number, eighth: number): void {
    const song = SONGS[this.song!]; const out = this.music; const hall = this.hall;
    const bars = Math.floor(b / 8); const i = b % 8; const bar = bars % 8; const pass = Math.floor(bars / 8);
    const sec = song.sections[song.form[pass % song.form.length]!]!; const last = bar === 7;
    const [root, ...triad] = CHORDS[sec.chords.split(' ')[bar]!]!;
    const tune = sec.tune.split(' ')[bar]!; const n = note(tune[i]!);
    if (n !== null) {
      let hold = 1; while (i + hold < 8 && tune[i + hold] === '.') hold++;
      const v = i % 4 === 0 ? 1 : 0.8;
      if (sec.lead === 'bell') for (const to of [out, hall]) this.bell(n, t, 0.12 * v, 0.8, to);
      else if (sec.lead === 'flute') for (const to of [out, hall]) this.flute(n, t, Math.min(hold, 6) * eighth * 0.95, 0.1 * v, to);
      else { this.pluck(n, t, 0.12 * v, out); this.pluck(n, t, 0.09 * v, hall); }
    }
    // Bas berjalan, petikan akor, dan alas lembut.
    const bass = song.drums === 2 ? [0, null, null, 0, 7, null, 12, null][i] : [0, null, null, null, 7, null, null, null][i];
    if (bass !== null && bass !== undefined) { this.tone(hz(root! - 12 + bass), t, eighth * 1.7, 0.3, 'triangle', out); this.tone(hz(root! - 12 + bass), t, eighth * 1.2, 0.14, 'sine', out); }
    if (i === 2 || i === 5 || (i === 6 && song.drums === 2)) triad.forEach((k, j) => this.pluck(root! + 12 + k + (root! < 45 ? 12 : 0), t + j * 0.014, 0.055, out, 0.2));
    if (i === 0) for (const k of triad) this.tone(hz(root! + 12 + k), t, eighth * 8, 0.022, 'sawtooth', hall, hz(root! + 12 + k), eighth * 2);
    if (!song.drums) return;
    // Kendang, tepuk, dan kecrek; baris terakhir diisi gulungan.
    if (i === 0 || (i === 5 && song.drums === 2)) this.tone(125, t, 0.17, 0.5, 'sine', out, 45);
    if (i === 4) this.hiss(t, 0.1, song.drums === 2 ? 0.2 : 0.12, 1700, 0.8, out);
    if (i === 3 || i === 7) this.tone(i === 3 ? 260 : 210, t, 0.1, 0.16, 'sine', out, 130);
    this.hiss(t, 0.035, i % 2 ? 0.075 : 0.04, 7500, 0.8, out, 'highpass');
    if (song.drums === 2) this.hiss(t + eighth / 2, 0.025, 0.03, 8500, 0.8, out, 'highpass');
    if (last && i >= 4 && song.drums === 2) for (const h of [0, eighth / 2]) this.tone(300 - (i - 4) * 40, t + h, 0.09, 0.14, 'sine', out, 120);
    if (bar === 0 && i === 0) for (const k of [0, 12]) this.bell(root! + k, t, 0.16, 2.4, hall);
  }
  /** Rekam lagu atau efek tanpa pengeras suara, untuk memeriksa kerasnya. */
  static async render(secs: number, what: SongName | Sfx): Promise<AudioBuffer> {
    const k = new AudioKit(); Object.assign(k.prefs, { music: true, sfx: true, voice: false });
    const c = new OfflineAudioContext(2, Math.ceil(secs * 44100), 44100); k.wire(c);
    if (what in SONGS) { k.playSong(what as SongName); for (let t = 0.05; t < secs; ) t = k.advance(t); } else void c.suspend(0.1).then(() => { k.sfx(what as Sfx); void c.resume(); });
    return c.startRendering();
  }
}
export const audio = new AudioKit();
export const renderAudio = AudioKit.render;
