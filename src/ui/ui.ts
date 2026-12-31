/** HUD, panel, dan momen layar. Hanya membaca state dan mengembalikan aksi. */
import gsap from 'gsap';
import { audio, type SoundPrefs } from '../audio/audio';
import { TAGLINE, TITLE } from '../config';
import { BOARD, GROUPS, GROUP_NAME, GROUP_TILES, DEFAULT_RULES, JAIL_FINE, MAX_DOUBLES, PARKING_TILE, QUICK_ROUNDS, SALARY, isProperty, prop } from '../engine/board';
import { CARDS, cardText } from '../engine/cards';
import { dollar, signed } from '../engine/format';
import {
  alive, buildRoom, canBuildAny, canTradeAny, countOwned, ownedBy, ownsGroup, rentOf, saleValue, wealth, whyNotBuild, whyNotPayJail, whyNotTrade,
  whyNotTradeTile, whyNotTravel,
} from '../engine/rules';
import type { ActionBody, DeckId, GameState, HouseRules, Mode, PlayerSetup, TradeOffer, TradeSide } from '../engine/types';
import { tempo, tween, wait } from '../game3d/tempo';
import { CHARS, GROUP_COLOR } from '../game3d/theme';
import { artUrl, cornerUrl, stripColor } from '../game3d/tileArt';
import type { InsetRect } from '../game3d/world';
import { el, esc, icon } from './dom';
import { installed, ipadGuide, onIPad } from './ipad';
import { watchText } from './watch';

/** Rancangan tukar yang isinya sudah berpindah tangan. */
const tradeStale = (s: GameState, o: TradeOffer): boolean => (o.give.tile !== null && s.holdings[o.give.tile]!.owner !== o.from) || (o.get.tile !== null && s.holdings[o.get.tile]!.owner !== o.to);

export type Portraits = Record<'open' | 'happy' | 'shock' | 'sad', string[]>;
export type Reply = (a: ActionBody) => void;

/** Judul melengkung dengan garis tepi tebal. */
export const titleArt = (): string => `<h1 aria-label="${TITLE}">${['ink', 'fill'].map((k) => `<span class="${k}" aria-hidden="true">${[...TITLE].map((c, i, a) => { const u = (i / (a.length - 1)) * 2 - 1; return `<i style="--r:${u * 7}deg;--y:${u * u * 0.2}em">${c}</i>`; }).join('')}</span>`).join('')}</h1>`;

export class UI {
  readonly root = document.getElementById('ui')!;
  /** Layar tontonan: tidak ada tombol permainan, dan statusnya ditulis besar. */
  tv = false;
  protected hud = el('<header id="hud"></header>');
  protected bar = el('<div id="bar"></div>');
  protected panel = el('<div id="panel"></div>');
  protected drawer = el('<aside id="drawer"></aside>');
  /** Papan nama: siapa yang harus bertindak sekarang. */
  private plate = el('<div id="turn" role="status"></div>');
  private moment = el('<div id="moment"></div>');
  private toasts = el('<div id="toasts" role="status"></div>');
  protected modal = el('<div id="modal"></div>');
  private bubble = el('<div id="bubble"></div>');
  protected drawerTab: 'aset' | 'tukar' | null = null;
  private offer: TradeOffer | null = null;
  /** Pilihan aturan yang sedang berlaku, untuk Bantuan. */
  protected rules: HouseRules = DEFAULT_RULES;
  private shownCash = new Map<number, number>();
  /** Dipanggil saat pemain memegang tombol lempar. */
  onGrab: (e: PointerEvent, done: () => void) => void = (_, done) => done();
  onHome: () => void = () => {};
  /** Petak yang sedang dibidik di Parkir Bebas. */
  onAim: (tile: number) => void = () => {};
  /** Nyalakan atau matikan kamera yang mendekat saat bidak berjalan; true bila selalu seluruh papan. */
  /** Gambar landmark 3D petak ke sebuah kanvas. */
  onModel: (tile: number, cv: HTMLCanvasElement) => void = () => {};
  onWide: () => boolean = () => false;
  isWide: () => boolean = () => false;
  /** Ketukan pada petak papan; hanya berarti saat memilih tujuan. */
  tapTile: (tile: number | null) => void = () => {};
  /** Pemain yang dikendalikan dari perangkat ini. */
  mine: (p: number) => boolean = () => true;
  /** Permainan jarak jauh: setiap orang memakai perangkatnya sendiri. */
  remote = false;
  /** Kembali ke layar pembuka untuk memilih cara main lain. */
  onWays: () => void = () => {};
  /** Penerima pilihan yang sedang ditunggu; kosong di luar giliran. */
  protected reply: Reply = () => {};
  portraits!: Portraits;
  bodyShot!: (character: number, mood: 'happy' | 'shock' | 'sad' | 'idle') => string;

  constructor() {
    this.root.append(this.hud, this.bar, this.panel, this.drawer, this.plate, this.moment, this.bubble, this.toasts, this.modal);
    // Tombol bisa menjadi dua baris; papan giliran naik mengikuti tingginya.
    new ResizeObserver(() => this.root.style.setProperty('--bar', `${this.bar.offsetHeight}px`)).observe(this.bar);
    this.root.addEventListener('click', (e) => { if ((e.target as Element).closest('button')) audio.sfx('click'); });
  }
  face(ch: number, mood: keyof Portraits = 'open', cls = ''): string {
    return `<span class="face ${cls}" style="--c:${CHARS[ch]!.color}"><img src="${this.portraits[mood][ch]}" alt=""></span>`;
  }

  // ── HUD ─────────────────────────────────────────────
  renderHud(s: GameState, turn: number | null): void {
    this.rules = s.rules; this.sign(s, turn, turn === null || this.mine(turn) ? '' : s.players[turn]!.kind === 'ai' ? 'Komputer sedang main' : 'Sedang main');
    const top = Math.max(...alive(s).map((p) => wealth(s, p)));
    const rich = alive(s).filter((p) => wealth(s, p) === top);
    const list = s.order.map((id) => s.players[id]!);
    this.hud.className = list.length > 5 ? 'many' : '';
    this.hud.innerHTML = `
      <div class="round"><b>${s.round}</b><span>${s.mode === 'cepat' ? `dari ${QUICK_ROUNDS}` : 'Ronde'}</span></div>
      <div class="players">${list.map((p) => `
        <div class="player ${p.id === turn ? 'on' : ''} ${p.bankrupt ? 'out' : ''}" data-p="${p.id}" style="--c:${CHARS[p.character]!.color}">
          <div class="who"><span class="name">${esc(p.name)}</span>${rich.length === 1 && rich[0] === p.id ? `<i class="crown">${icon.crown}</i>` : ''}<span class="purse">${icon.coin}<span class="cash" style="--n:${dollar(this.shownCash.get(p.id) ?? p.cash).length}">${dollar(this.shownCash.get(p.id) ?? p.cash)}</span></span>
            <div class="pips">${GROUPS.flatMap((g) => GROUP_TILES[g].filter((t) => s.holdings[t]!.owner === p.id).map((t) => `<i style="background:${GROUP_COLOR[g]}"></i>`)).join('')}</div></div>
          <div class="medal">${this.face(p.character)}${p.inJail ? '<em class="cell"></em>' : ''}</div>
          ${p.bankrupt ? '<em class="tag dead">Bangkrut</em>' : p.id === turn ? '<em class="tag">Giliran</em>' : ''}
          ${p.inJail ? `<em class="tag jail">${this.tv ? `Di penjara${p.jailTurns ? `, gagal ${p.jailTurns}/3` : ''}` : `Penjara${p.jailTurns ? ` ${p.jailTurns}/3` : ''}`}</em>` : ''}
        </div>`).join('')}</div>
      <nav><button data-b="view" aria-label="Kamera">${this.viewIcon()}</button><button data-b="speed" aria-label="Kecepatan">${tempo.speed}×</button><button data-b="sound" aria-label="Suara">${audio.muted ? icon.mute : icon.sound}</button><button data-b="help" aria-label="Bantuan">${icon.help}</button><button data-b="home" aria-label="Beranda">${icon.home}</button></nav>`;
    for (const p of list) this.shownCash.set(p.id, p.cash);
    this.hud.querySelectorAll<HTMLButtonElement>('nav button').forEach((b) => { b.onclick = () => this.nav(b); });
  }
  private viewIcon(): string { return this.isWide() ? icon.near : icon.wide; }
  private nav(b: HTMLButtonElement): void {
    switch (b.dataset.b) {
      case 'view': this.toast(this.onWide() ? 'Kamera selalu menampilkan seluruh papan' : 'Kamera mendekat saat bidak berjalan'); b.innerHTML = this.viewIcon(); break;
      case 'speed': tempo.setSpeed(tempo.speed === 1 ? 2 : 1); b.textContent = `${tempo.speed}×`; break;
      case 'sound': this.soundDialog(() => { b.innerHTML = audio.muted ? icon.mute : icon.sound; }); break;
      case 'help': this.help(); break;
      case 'home': this.confirm('Kembali ke lobi?', this.remote ? 'Kamu keluar dari ruang. Untuk kembali, buka lagi Main jarak jauh.' : 'Permainan tersimpan dan bisa dilanjutkan kapan saja.', 'Ke lobi', () => this.onHome()); break;
    }
  }
  /** Angka uang berhitung ke nilai baru, dengan selisih melayang. */
  cash(p: number, value: number, delta: number): void {
    const card = this.hud.querySelector(`[data-p="${p}"]`);
    const out = card?.querySelector<HTMLElement>('.cash');
    if (!card || !out) return;
    const n = { v: this.shownCash.get(p) ?? value };
    this.shownCash.set(p, value);
    out.style.setProperty('--n', String(Math.max(dollar(n.v).length, dollar(value).length)));
    gsap.to(n, { v: value, duration: 0.5, onUpdate: () => { out.textContent = dollar(Math.round(n.v / 10) * 10); }, onComplete: () => { out.textContent = dollar(value); } });
    if (delta) {
      // Wajahnya ikut senang atau kaget sebentar.
      const img = card.querySelector<HTMLImageElement>('.medal img');
      if (img) { const ch = this.portraits.open.indexOf(img.src); if (ch >= 0) { img.src = this.portraits[delta > 0 ? 'happy' : 'shock'][ch]!; void wait(1.3).then(() => { img.src = this.portraits.open[ch]!; }); } }
      gsap.fromTo(card.querySelector('.purse'), { scale: 1.14 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' });
      const f = el(`<b class="delta ${delta > 0 ? 'up' : 'down'}">${signed(delta)}</b>`); card.append(f);
      void tween(f, { y: 26, opacity: 0, duration: 1.3, ease: 'power1.in' }).then(() => f.remove());
    }
  }
  hudPoint(p: number): { x: number; y: number } | null { const r = this.hud.querySelector(`[data-p="${p}"]`)?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height } : null; }
  toast(html: string, ch?: number): void {
    const t = el(`<div class="toast">${ch === undefined ? '' : this.face(ch)}<span>${html}</span></div>`);
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild!.remove();
    gsap.from(t, { y: 18, opacity: 0, duration: 0.2 }); gsap.to(t, { opacity: 0, delay: 2.4, duration: 0.3, onComplete: () => t.remove() });
  }
  setBubble(text: string | null, at?: { x: number; y: number }): void {
    this.bubble.style.display = text === null ? 'none' : 'block';
    if (text !== null && at) { if (this.bubble.textContent !== text) this.bubble.textContent = text; this.bubble.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`; }
  }
  /** Papan nama di bawah: wajah, nama, dan apa yang sedang ditunggu. */
  private sign(s: GameState, p: number | null, status: string): void {
    if (p === null) { this.plate.innerHTML = ''; return; }
    const x = s.players[p]!; const own = this.remote && this.mine(p); this.root.style.setProperty('--turn', CHARS[x.character]!.color);
    const text = status || (x.inJail ? `Di penjara, sudah gagal ${x.jailTurns} dari 3` : '');
    const html = `${this.face(x.character)}<div><b>${own ? 'Giliranmu' : `Giliran ${esc(x.name)}`}</b>${text ? `<small>${text}</small>` : ''}</div>`;
    if (this.plate.innerHTML === html) return;
    const fresh = this.plate.dataset.p !== String(p); this.plate.dataset.p = String(p); this.plate.innerHTML = html;
    if (fresh) gsap.fromTo(this.plate.children, { scale: 0.7 }, { scale: 1, duration: 0.3, ease: 'back.out(2)', clearProps: 'transform' });
  }
  /** Layar TV: siapa yang ditunggu dan apa yang sedang ia pilih di HP-nya. */
  watch(s: GameState, p: number, away: boolean): void {
    const x = s.players[p]!; const w = watchText(s, p, away); this.root.style.setProperty('--turn', CHARS[x.character]!.color); this.plate.dataset.p = String(p);
    this.plate.innerHTML = `${this.face(x.character, w.mood)}<div><b>${esc(w.title)}</b><small>${esc(w.text)}</small></div>${w.tile === null ? '' : `<i class="stamp"><i style="background-image:url(${artUrl(w.tile)})"></i></i>`}`;
    this.plate.classList.toggle('jailed', x.inJail && s.phase.type === 'preRoll'); this.root.classList.add('asking');
  }
  /** Menunggu pemain di perangkat lain; bila ia terputus, komputer boleh menggantikan. */
  waiting(s: GameState, p: number, away: boolean, takeOver: (() => void) | null): void {
    const name = s.players[p]!.name; this.sign(s, p, away ? 'Terputus. Menunggu tersambung lagi…' : 'Menunggu pilihannya…'); this.bar.innerHTML = '';
    if (away && takeOver) this.actions([{ label: 'Biarkan komputer main', sub: `Sampai ${name} tersambung lagi`, icon: icon.robot, id: 'takeover', go: takeOver }]);
  }
  /** Kabar sambungan yang tetap tampil; null menghapusnya. */
  link(text: string | null): void { this.root.querySelector('#link')?.remove(); if (text) this.root.append(el(`<div id="link" role="status">${esc(text)}</div>`)); }
  closeModal(): void { this.modal.innerHTML = ''; }
  clear(): void { this.shownCash.clear(); this.root.classList.remove('asking'); this.plate.innerHTML = ''; this.bar.innerHTML = ''; this.panel.innerHTML = ''; this.panel.className = ''; this.drawer.innerHTML = ''; this.moment.innerHTML = ''; this.setBubble(null); }
  /** Tutup panel keputusan; laci aset tetap terbuka selama pemain mengelola. */
  settle(keepDrawer: boolean): void { this.root.classList.remove('asking'); this.bar.innerHTML = ''; this.panel.innerHTML = ''; this.panel.className = ''; this.tapTile = () => {}; this.reply = () => {}; this.plate.classList.remove('jailed'); if (!keepDrawer) this.closeDrawer(); }
  protected closeDrawer(): void { this.root.classList.remove('drawer-open'); this.drawer.innerHTML = ''; this.drawerTab = null; this.offer = null; }
  get managing(): boolean { return this.drawerTab !== null; }

  // ── Keputusan manusia ───────────────────────────────
  ask(s: GameState, p: number): Promise<ActionBody> {
    const doing = { order: '', preRoll: s.extraRoll ? 'Kembar, lempar lagi' : '', buy: '', build: '', travel: '', debt: '', trade: '', gameOver: '' }[s.phase.type];
    if (s.phase.type !== 'order') this.sign(s, p, doing);
    this.root.classList.add('asking');
    return new Promise((resolve) => {
      const born = performance.now();
      // Ketukan untuk mempercepat animasi jangan sampai menekan tombol yang baru saja muncul.
      const reply: Reply = (a) => { if ((a.type === 'PAY_JAIL' || a.type === 'USE_JAIL_CARD') && performance.now() - born < 450) return; resolve(a); };
      this.reply = reply;
      switch (s.phase.type) {
        case 'order': this.actions([{ label: 'Tentukan urutan', sub: 'Angka tertinggi mulai duluan', main: true, go: () => reply({ type: 'ROLL_ORDER' }) }]); break;
        case 'preRoll': this.askTurn(s, p, reply); break;
        case 'buy': this.askBuy(s, p, s.phase.tile, reply); break;
        case 'build': this.askBuild(s, p, s.phase.tile, reply); break;
        case 'travel': this.askTravel(s, p, reply); break;
        case 'debt': this.askDebt(s, p, reply); break;
        case 'trade': this.askTrade(s, s.phase.offer, reply); break;
        case 'gameOver': break;
      }
    });
  }
  private actions(list: { label: string; sub?: string; main?: boolean; icon?: string; off?: string | null; grab?: boolean; id?: string; go: () => void }[]): void {
    this.bar.innerHTML = '';
    for (const a of list) {
      const b = el(`<button class="act ${a.main ? 'main' : ''}" ${a.off ? 'aria-disabled="true"' : ''} ${a.id ? `data-act="${a.id}"` : ''}>${a.icon ? `<i>${a.icon}</i>` : ''}<span><b>${esc(a.label)}</b>${a.off || a.sub ? `<small>${esc(a.off ?? a.sub!)}</small>` : ''}</span></button>`);
      if (a.grab) {
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.closeDrawer(); this.bar.classList.add('held'); this.onGrab(e, () => { this.bar.classList.remove('held'); a.go(); }); });
        b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.go(); } });
      } else b.onclick = () => { if (!a.off) a.go(); };
      this.bar.append(b);
    }
    // Nilai akhir ditulis eksplisit: transisi CSS tombol membuat `from` salah membaca posisi akhirnya.
    gsap.fromTo(this.bar.children, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22, stagger: 0.03, clearProps: 'transform,opacity' });
  }
  private askTurn(s: GameState, p: number, reply: Reply): void {
    const me = s.players[p]!;
    const open = (tab: 'aset' | 'tukar') => () => { this.drawerTab = this.drawerTab === tab ? null : tab; this.renderDrawer(s, p, reply); };
    const [build, trade] = [canBuildAny(s, p), canTradeAny(s, p)];
    this.actions([
      ...(ownedBy(s, p).length || me.jailCards.length ? [{ label: 'Asetku', icon: icon.bag, id: 'aset', go: open('aset') }] : []),
      ...(build ? [{ label: 'Bangun', icon: icon.build, id: 'build', go: open('aset') }] : []),
      ...(trade ? [{ label: 'Tukar', icon: icon.swap, id: 'trade', go: open('tukar') }] : []),
      ...(me.inJail ? [{ label: `Bayar ${dollar(JAIL_FINE)}`, sub: 'Keluar, lalu lempar dadu', off: whyNotPayJail(s, p), id: 'payjail', go: () => reply({ type: 'PAY_JAIL' }) }] : []),
      ...(me.inJail && me.jailCards.length ? [{ label: 'Pakai kartu', sub: 'Keluar, lalu lempar dadu', id: 'jailcard', go: () => reply({ type: 'USE_JAIL_CARD' }) }] : []),
      { label: me.inJail ? 'Coba angka kembar' : s.extraRoll ? 'Kembar! Lempar lagi' : 'Lempar dadu', sub: me.inJail ? me.jailTurns === 2 ? 'Percobaan terakhir. Kembar atau tidak, kamu keluar gratis' : `Percobaan ke-${me.jailTurns + 1} dari 3. Gagal berarti tetap di penjara` : s.doubles === MAX_DOUBLES - 1 ? 'Awas! Kembar sekali lagi masuk penjara' : 'Tahan untuk mengocok, lepas untuk melempar', main: true, icon: icon.dice, grab: true, id: 'roll', go: () => reply({ type: 'ROLL' }) },
    ]);
    if (this.drawerTab === 'tukar' && !trade) this.drawerTab = 'aset';
    this.renderDrawer(s, p, reply);
  }
  /** Baris pembuka kartu keputusan: siapa yang memilih dan untuk apa. */
  protected asks(s: GameState, p: number, kind: string, what: string): string { const x = s.players[p]!; return `<div class="asks" style="--c:${CHARS[x.character]!.color}">${this.face(x.character)}<b>${esc(x.name)}</b><span class="${kind}">${what}</span></div>`; }
  /** Daftar sewa: hanya untuk dibaca, jadi tampil sebagai tabel dan bukan deretan kotak seperti tombol. */
  private rentTable(tile: number): string {
    const t = prop(tile);
    const rows: [string, string][] = t.kind === 'city'
      ? t.rent.map((r, i) => [i === 0 ? 'Tanah' : i === 5 ? icon.hotel : `<b>${i}</b>${icon.house}`, dollar(r)])
      : t.kind === 'transport' ? [['Punya 1', '$250'], ['Punya 2', '$500'], ['Punya 3', '$1.000'], ['Punya 4', '$2.000']] : [['Punya 1', 'dadu × $40'], ['Punya 2', 'dadu × $100']];
    return `<dl class="rents" style="--n:${rows.length}">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  }
  private progress(s: GameState, tile: number, p: number): string {
    const { group } = prop(tile); const ids = GROUP_TILES[group];
    return `<div class="progress">${ids.map((t) => { const o = s.holdings[t]!.owner; return `<i style="${o === null ? '' : `background:${CHARS[s.players[o]!.character]!.color}`}" class="${t === tile ? 'here' : ''}"></i>`; }).join('')}<span>Punyamu ${countOwned(s, p, group)} dari ${ids.length} di ${GROUP_NAME[group]}</span></div>`;
  }
  private hero(tile: number): string { const t = prop(tile); return `<div class="hero" style="--c:${GROUP_COLOR[t.group]};--w:${Math.max(...t.name.split(' ').map((w) => w.length))}"><div><h2>${t.name}</h2><span>${GROUP_NAME[t.group]}</span></div><div class="pop"><i class="stamp"><i style="background-image:url(${artUrl(tile)})"></i></i><canvas data-model="${tile}" role="img" aria-label="Landmark ${t.name}"></canvas></div></div>`; }
  protected show(html: string, cls: string): HTMLElement {
    this.panel.innerHTML = html; this.panel.className = cls; const card = this.panel.firstElementChild as HTMLElement;
    const cv = card.querySelector<HTMLCanvasElement>('[data-model]'); if (cv) this.onModel(Number(cv.dataset.model), cv);
    return card;
  }
  protected enter(c: HTMLElement): void { gsap.from(c, { y: 60, opacity: 0, rotation: 1.5, duration: 0.3, ease: 'back.out(1.4)' }); }
  private askBuy(s: GameState, p: number, tile: number, reply: Reply): void {
    const t = prop(tile); const me = s.players[p]!; const poor = me.cash < t.price;
    this.bar.innerHTML = '';
    const c = this.show(`<section class="card buy side-card">${this.asks(s, p, 'beli', t.kind === 'city' ? 'Beli tanah' : 'Beli tempat ini')}${this.hero(tile)}<div class="body">${this.progress(s, tile, p)}<div class="info"><h3>Daftar sewa <small>yang dibayar pemain lain kepadamu</small></h3>${this.rentTable(tile)}</div>
      <p class="note">${t.kind === 'city' ? `Rumah dibangun nanti, saat kamu mendarat lagi di sini: <b>${dollar(t.houseCost)}</b> per rumah. ` : ''}Uangmu <b>${dollar(me.cash)}</b>${poor ? ', belum cukup untuk membeli.' : `, sisa <b>${dollar(me.cash - t.price)}</b> setelah membeli.`}</p>
      <div class="row"><button class="btn big" data-act="skip">Lewati</button><button class="btn gold big" data-act="buy" ${poor ? 'disabled' : ''}>${t.kind === 'city' ? 'Beli tanah' : 'Beli'}<small>${dollar(t.price)}</small></button></div></div></section>`, 'side');
    c.querySelector<HTMLButtonElement>('[data-act=buy]')!.onclick = () => reply({ type: 'BUY' });
    c.querySelector<HTMLButtonElement>('[data-act=skip]')!.onclick = () => reply({ type: 'DECLINE' });
    this.enter(c);
  }

  /** Mendarat lagi di kota sendiri: pilih 1–4 rumah, atau hotel bila sudah 4 rumah. */
  private askBuild(s: GameState, p: number, tile: number, reply: Reply): void {
    const t = prop(tile); if (t.kind !== 'city') return;
    const level = s.holdings[tile]!.houses; const room = buildRoom(s, tile); const { cash } = s.players[p]!; const hotel = level === 4;
    let count = Math.min(room, Math.floor(cash / t.houseCost));
    this.bar.innerHTML = '';
    const c = this.show(`<section class="card buy side-card">${this.asks(s, p, 'bangun', hotel ? 'Bangun hotel' : 'Tambah rumah')}${this.hero(tile)}<div class="body">
      <div class="growth" data-growth aria-live="polite"></div>
      ${hotel ? '' : `<h3>Mau tambah berapa rumah?</h3><div class="counts" role="group" aria-label="Tambah rumah">${Array.from({ length: room }, (_, i) => i + 1).map((n) => `<button data-n="${n}" aria-label="Tambah ${n} rumah, bayar ${dollar(n * t.houseCost)}" ${n * t.houseCost > cash ? 'disabled' : ''}><b>+${n}</b><small>${n * t.houseCost > cash ? 'Uang kurang' : `Bayar ${dollar(n * t.houseCost)}`}</small></button>`).join('')}</div>`}
      <div class="deal" data-deal aria-live="polite"></div>
      <p class="note" data-note></p>
      <div class="row"><button class="btn big" data-act="skip">Tidak dulu</button><button class="btn gold big" data-act="buildhere"></button></div></div></section>`, 'side');
    const paint = () => {
      const cost = count * t.houseCost;
      c.querySelectorAll<HTMLElement>('[data-n]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.n) === count)));
      const now = level ? `${level} rumah` : 'Belum ada rumah'; const next = hotel ? 'Hotel' : `${level + count} rumah`;
      const slots = (add: number) => hotel && add ? `<i class="new">${icon.hotel}</i>` : [0, 1, 2, 3].map((i) => `<i class="${i < level ? '' : i < level + add ? 'new' : 'none'}">${icon.house}</i>`).join('');
      c.querySelector('[data-growth]')!.innerHTML = `<div><small>Sekarang</small><b>${now}</b><span>${slots(0)}</span></div><div class="to">${icon.next}</div><div class="after"><small>Setelah dibangun</small><b>${next}</b><span>${slots(count)}</span></div>`;
      c.querySelector('[data-deal]')!.innerHTML = `<div class="out"><small>Kamu bayar</small><b>−${dollar(cost)}</b><span>ke bank, sekali saja</span></div><div class="in"><small>Sewa dari lawan</small><b>+${dollar(t.rent[level + count]!)}</b><span>tiap mendarat, tadinya ${dollar(rentOf(s, tile))}</span></div>`;
      c.querySelector('[data-note]')!.innerHTML = `Uangmu <b>${dollar(cash)}</b>, sisa <b>${dollar(cash - cost)}</b> setelah membangun.`;
      c.querySelector('[data-act=buildhere]')!.innerHTML = `${hotel ? 'Bangun hotel' : `Tambah ${count} rumah`}<small>Bayar ${dollar(cost)}</small>`;
    };
    paint();
    c.querySelectorAll<HTMLButtonElement>('[data-n]').forEach((b) => { b.onclick = () => { count = Number(b.dataset.n); paint(); }; });
    c.querySelector<HTMLButtonElement>('[data-act=buildhere]')!.onclick = () => reply({ type: 'BUILD', tile, count });
    c.querySelector<HTMLButtonElement>('[data-act=skip]')!.onclick = () => reply({ type: 'DECLINE' });
    this.enter(c);
  }

  /** Apa yang terjadi bila pemain pergi ke petak ini. */
  protected outcome(s: GameState, p: number, tile: number): string {
    const t = BOARD[tile]!; const me = s.players[p]!;
    if (isProperty(t)) {
      const { owner, houses } = s.holdings[tile]!;
      if (owner === null) return s.rules.lapFirst && !me.lapped && tile > PARKING_TILE ? 'Belum bisa dibeli di putaran pertama' : `Dijual ${dollar(t.price)}`;
      if (owner !== p) return `Bayar sewa ${dollar(rentOf(s, tile, s.dice[0] + s.dice[1]))} ke ${esc(s.players[owner]!.name)}`;
      return t.kind === 'city' && !s.rules.fullGroup && houses < 5 ? (houses === 4 ? 'Milikmu, bisa jadi hotel' : 'Milikmu, bisa bangun rumah') : 'Milikmu';
    }
    return t.kind === 'tax' ? `Bayar pajak ${dollar(t.amount)}` : t.kind === 'card' ? 'Ambil satu kartu' : t.kind === 'go' ? `Terima ${dollar(SALARY)}` : 'Hanya mampir';
  }
  /** Parkir Bebas: bidik petak di papan atau geser dengan tombol panah, lalu berangkat. */
  protected askTravel(s: GameState, p: number, reply: Reply): void {
    this.bar.innerHTML = '';
    const stops = BOARD.map((_, i) => (PARKING_TILE + i) % 40).filter((t) => !whyNotTravel(s, p, t));
    let at = stops.indexOf(0);
    const c = this.show(`<section class="card travel">${this.asks(s, p, 'beli', 'Parkir Bebas')}<h2>Mau pergi ke mana?</h2><p>Ketuk petak di papan, atau pakai panah.</p>
      <div class="pick"><button class="btn" data-step="-1" aria-label="Petak sebelumnya">${icon.prev}</button><div data-stop aria-live="polite"></div><button class="btn" data-step="1" aria-label="Petak berikutnya">${icon.next}</button></div>
      <div class="row"><button class="btn big" data-act="skip">Tetap di sini</button><button class="btn gold big" data-act="travel"></button></div></section>`, 'center');
    const paint = () => {
      const tile = stops[at]!; const t = BOARD[tile]!;
      c.querySelector('[data-stop]')!.innerHTML = `<i class="stamp"><i style="background-image:url(${tile % 10 ? artUrl(tile) : cornerUrl(tile)})"></i></i><div><b>${t.name}</b><span>${this.outcome(s, p, tile)}</span>${tile > 0 && tile < PARKING_TILE ? `<small>Lewat MULAI, terima ${dollar(SALARY)}</small>` : ''}</div>`;
      c.querySelector('[data-act=travel]')!.textContent = tile % 10 === 0 ? (tile === 0 ? 'Ke MULAI' : 'Mampir ke penjara') : `Ke ${t.name}`;
      this.onAim(tile);
    };
    paint();
    this.tapTile = (tile) => { const i = tile === null ? -1 : stops.indexOf(tile); if (i >= 0) { at = i; audio.sfx('click'); paint(); } };
    c.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => { b.onclick = () => { at = (at + Number(b.dataset.step) + stops.length) % stops.length; paint(); }; });
    c.querySelector<HTMLButtonElement>('[data-act=travel]')!.onclick = () => reply({ type: 'TRAVEL', tile: stops[at]! });
    c.querySelector<HTMLButtonElement>('[data-act=skip]')!.onclick = () => reply({ type: 'DECLINE' });
    this.enter(c);
  }

  // ── Aset, uang kurang ───────────────────────────────
  private assetRows(s: GameState, p: number, debt: boolean): string {
    const mine = ownedBy(s, p); const cards = s.players[p]!.jailCards.length;
    const btn = (type: 'BUILD' | 'SELL', tile: number, label: string, amount: number, cls: string) => `<button class="btn small ${cls}" data-do="${type}" data-t="${tile}">${label}<small>${signed(amount)}</small></button>`;
    return GROUPS.filter((g) => mine.some((t) => prop(t).group === g)).map((g) => `<div class="grp"><h4><span style="background:${GROUP_COLOR[g]}">${GROUP_NAME[g]}</span>${ownsGroup(s, p, g) ? '<em>Lengkap</em>' : `${countOwned(s, p, g)} dari ${GROUP_TILES[g].length}`}</h4>${GROUP_TILES[g].filter((t) => s.holdings[t]!.owner === p).map((id) => {
      const t = prop(id); const n = s.holdings[id]!.houses;
      const b = debt ? btn('SELL', id, n ? 'Jual 1 rumah' : 'Jual tanah', saleValue(s, id), 'orange')
        : t.kind === 'city' && !whyNotBuild(s, p, id) ? btn('BUILD', id, n === 4 ? 'Jadi hotel' : `Rumah ke-${n + 1}`, -t.houseCost, 'gold') : '';
      const rent = t.kind === 'utility' ? `Sewa dadu × ${dollar(rentOf(s, id, 1))}` : `Sewa ${dollar(rentOf(s, id))}${t.kind === 'city' && b && !debt ? `, jadi <b class="up2">${dollar(t.rent[n + 1]!)}</b>` : ''}`;
      return `<div class="asset"><img src="${artUrl(id)}" alt=""><div><b>${t.name}</b><small>${debt && n === 5 ? 'Hotel = 5 rumah' : rent}</small><i class="lv">${n === 5 ? icon.hotel : icon.house.repeat(n)}</i></div><div class="btns">${b}</div></div>`;
    }).join('')}</div>`).join('') + (cards && !debt ? `<p class="empty">Kartu bebas penjara: ${cards}</p>` : '');
  }
  private bindAssets(root: HTMLElement, reply: Reply): void {
    root.querySelectorAll<HTMLButtonElement>('[data-do]').forEach((b) => { b.onclick = () => reply({ type: b.dataset.do as 'BUILD' | 'SELL', tile: Number(b.dataset.t) }); });
  }
  protected renderDrawer(s: GameState, p: number, reply: Reply): void {
    if (!this.drawerTab) { this.closeDrawer(); return; }
    const me = s.players[p]!; const fresh = !this.drawer.firstElementChild;
    const scroll = this.drawer.querySelector('.scroll')?.scrollTop ?? 0;
    this.root.classList.add('drawer-open');
    this.drawer.innerHTML = `<section class="sheet" style="--c:${CHARS[me.character]!.color}"><header>${this.face(me.character)}<div><h3>Aset ${esc(me.name)}</h3><span>${dollar(me.cash)}</span></div><button class="x" aria-label="Tutup">${icon.close}</button></header>
      ${canTradeAny(s, p) ? `<div class="tabs"><button class="btn ${this.drawerTab === 'aset' ? 'gold' : ''}" data-tab="aset">Properti</button><button class="btn ${this.drawerTab === 'tukar' ? 'gold' : ''}" data-tab="tukar"><i>${icon.swap}</i>Tukar</button></div>` : ''}
      <div class="scroll">${this.drawerTab === 'aset' ? this.assetRows(s, p, false) : ''}</div></section>`;
    this.drawer.querySelector<HTMLButtonElement>('.x')!.onclick = () => this.closeDrawer();
    this.drawer.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => { b.onclick = () => { this.drawerTab = b.dataset.tab as 'aset' | 'tukar'; this.renderDrawer(s, p, reply); }; });
    const box = this.drawer.querySelector<HTMLElement>('.scroll')!;
    if (this.drawerTab === 'aset') this.bindAssets(box, reply); else this.renderTrade(box, s, p, reply);
    box.scrollTop = scroll;
    if (fresh) gsap.from(this.drawer.firstElementChild, { x: '105%', duration: 0.28, ease: 'power3.out' });
  }
  private askDebt(s: GameState, p: number, reply: Reply): void {
    if (s.phase.type !== 'debt') return;
    this.bar.innerHTML = ''; const { debt } = s.phase; const me = s.players[p]!; const short = debt.amount - me.cash;
    const scroll = this.panel.querySelector('.scroll')?.scrollTop ?? 0;
    const why = { rent: `sewa ${debt.tile === undefined ? '' : BOARD[debt.tile]!.name}`, tax: 'pajak', card: 'kartu', jail: 'denda penjara' }[debt.reason];
    const c = this.show(`<section class="card debt"><header>${this.face(me.character, 'sad')}<div><h2>Uang kurang ${dollar(short)}</h2><p><b>${esc(me.name)}, pilih yang mau dijual.</b> Kamu harus membayar ${why} <b>${dollar(debt.amount)}</b> ke ${debt.creditor === null ? 'bank' : esc(s.players[debt.creditor]!.name)}. Uangmu <b>${dollar(me.cash)}</b>.</p></div></header>
      <div class="meter"><i style="width:${(me.cash / debt.amount) * 100}%"></i></div><div class="scroll">${this.assetRows(s, p, true)}</div><button class="btn gold big" data-act="autosell">Jual otomatis<small>Secukupnya, mulai dari yang termurah</small></button></section>`, 'center');
    this.bindAssets(c, reply); c.querySelector('.scroll')!.scrollTop = scroll;
    c.querySelector<HTMLButtonElement>('[data-act=autosell]')!.onclick = () => reply({ type: 'SELL_AUTO' });
  }

  // ── Tukar ───────────────────────────────────────────
  private renderTrade(box: HTMLElement, s: GameState, p: number, reply: Reply): void {
    const others = alive(s).filter((x) => x !== p);
    if (!this.offer || this.offer.from !== p || s.players[this.offer.to]!.bankrupt || tradeStale(s, this.offer)) this.offer = { from: p, to: others[0]!, give: { cash: 0, tile: null }, get: { cash: 0, tile: null } };
    const o = this.offer; const again = () => { const y = box.scrollTop; this.renderTrade(box, s, p, reply); box.scrollTop = y; };
    const side = (key: 'give' | 'get', who: number) => { const x = o[key]; return `<div class="side" data-side="${key}"><h4>${key === 'give' ? 'Kamu beri' : 'Kamu dapat'}</h4>
      <div class="money"><button class="btn" data-m="-100">−</button><b>${dollar(x.cash)}</b><button class="btn" data-m="100">+</button><button class="btn" data-m="1000">+$1.000</button></div>
      ${ownedBy(s, who).map((t) => { const off = whyNotTradeTile(s, who, t); return `<button class="chip ${x.tile === t ? 'sel' : ''}" data-tile="${t}" ${off ? `aria-disabled="true"` : ''} style="--c:${stripColor(t)}">${prop(t).name}<small>${off ? esc(off) : dollar(prop(t).price)}</small></button>`; }).join('') || '<p class="empty">Tidak punya properti</p>'}</div>`; };
    const why = whyNotTrade(s, o);
    box.innerHTML = `<div class="rivals">${others.map((x) => `<button class="${x === o.to ? 'sel' : ''}" data-to="${x}">${this.face(s.players[x]!.character)}<small>${esc(s.players[x]!.name)}</small></button>`).join('')}</div><div class="sides">${side('give', p)}${side('get', o.to)}</div>
      <button class="btn gold big" data-act="offer" ${why ? 'disabled' : ''}>Tawarkan<small>${why ? esc(why) : `ke ${esc(s.players[o.to]!.name)}`}</small></button>`;
    box.querySelectorAll<HTMLButtonElement>('[data-to]').forEach((b) => { b.onclick = () => { o.to = Number(b.dataset.to); o.get = { cash: 0, tile: null }; again(); }; });
    box.querySelectorAll<HTMLElement>('.side').forEach((d) => {
      const x: TradeSide = o[d.dataset.side as 'give' | 'get']; const pl = s.players[d.dataset.side === 'give' ? p : o.to]!;
      d.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => { b.onclick = () => { x.cash = Math.max(0, Math.min(pl.cash, x.cash + Number(b.dataset.m))); again(); }; });
      d.querySelectorAll<HTMLButtonElement>('[data-tile]').forEach((b) => { b.onclick = () => { if (b.getAttribute('aria-disabled')) return; const t = Number(b.dataset.tile); x.tile = x.tile === t ? null : t; again(); }; });
    });
    box.querySelector<HTMLButtonElement>('[data-act=offer]')!.onclick = () => { const offer = structuredClone(o); this.closeDrawer(); reply({ type: 'PROPOSE_TRADE', offer }); };
  }
  private sideList(x: TradeSide): string {
    const rows = [...(x.tile === null ? [] : [`<li style="--c:${stripColor(x.tile)}">${prop(x.tile).name}<small>${dollar(prop(x.tile).price)}</small></li>`]), ...(x.cash ? [`<li class="cashline">${dollar(x.cash)}</li>`] : [])];
    return `<ul>${rows.join('') || '<li class="none">Tidak ada</li>'}</ul>`;
  }
  private askTrade(s: GameState, o: TradeOffer, reply: Reply): void {
    this.bar.innerHTML = ''; const [a, b] = [s.players[o.from]!, s.players[o.to]!];
    const c = this.show(`<section class="card trade"><header>${this.face(a.character, 'happy')}<div><h2>Tawaran untuk ${esc(b.name)}</h2><p>dari ${esc(a.name)}</p></div>${this.face(b.character)}</header><div class="sides"><div><h4>${esc(b.name)} dapat</h4>${this.sideList(o.give)}</div><div><h4>${esc(b.name)} beri</h4>${this.sideList(o.get)}</div></div><div class="row"><button class="btn gold big" data-act="yes">Setuju</button><button class="btn red big" data-act="no">Tolak</button></div></section>`, 'center');
    c.querySelector<HTMLButtonElement>('[data-act=yes]')!.onclick = () => reply({ type: 'ACCEPT_TRADE' }); c.querySelector<HTMLButtonElement>('[data-act=no]')!.onclick = () => reply({ type: 'REJECT_TRADE' });
  }

  // ── Momen ───────────────────────────────────────────
  protected stage(html: string): HTMLElement { const m = el(html); this.moment.append(m); return m; }
  async turnBanner(s: GameState, p: number): Promise<void> {
    const x = s.players[p]!; const m = this.stage(`<div class="turn-banner" style="--c:${CHARS[x.character]!.color}">${this.face(x.character, 'happy')}<div><small>${this.remote ? 'Ayo main' : x.inJail ? 'Di penjara, giliran' : 'Giliran'}</small><b>${this.remote ? 'Giliranmu!' : esc(x.name)}</b></div></div>`);
    await tween(m, { startAt: { x: '-60vw' }, x: 0, duration: 0.3, ease: 'back.out(1.2)' }); await wait(0.8); await tween(m, { x: '60vw', opacity: 0, duration: 0.2, ease: 'power2.in' }); m.remove();
  }
  /** Kabar penting satu pemain, cukup lama untuk dibaca. */
  async notice(s: GameState, p: number, mood: keyof Portraits, title: string, sub: string): Promise<void> {
    const x = s.players[p]!; const m = this.stage(`<div class="turn-banner notice" role="status" style="--c:${CHARS[x.character]!.color}">${this.face(x.character, mood)}<div><small>${esc(x.name)}</small><b>${esc(title)}</b><p>${esc(sub)}</p></div></div>`);
    await tween(m, { startAt: { y: 40, opacity: 0 }, y: 0, opacity: 1, duration: 0.25, ease: 'back.out(1.4)' }); await wait(this.tv ? 2.4 : 1.7); await tween(m, { opacity: 0, duration: 0.2 }); m.remove();
  }
  async orderRolls(s: GameState, rolls: { player: number; dice: [number, number] }[], reroll: boolean): Promise<void> {
    const best = Math.max(...rolls.map((r) => r.dice[0] + r.dice[1]));
    const m = this.stage(`<div class="order"><h2>${reroll ? 'Seri! Lempar ulang' : 'Siapa mulai duluan?'}</h2><div>${rolls.map((r) => { const x = s.players[r.player]!; const n = r.dice[0] + r.dice[1]; return `<div class="${n === best ? 'best' : ''}" style="--c:${CHARS[x.character]!.color}">${this.face(x.character, n === best ? 'happy' : 'open')}<span>${esc(x.name)}</span><b>${n}</b><small>${r.dice[0]} + ${r.dice[1]}</small></div>`; }).join('')}</div></div>`);
    audio.sfx('dice'); gsap.from(m.querySelectorAll('.order>div>div'), { y: 50, opacity: 0, stagger: 0.07, duration: 0.3, ease: 'back.out(1.6)' });
    await wait(1.5 + rolls.length * 0.08); await tween(m, { opacity: 0, duration: 0.2 }); m.remove();
  }
  async diceSum(d: [number, number], note: string): Promise<void> {
    const m = this.stage(`<div class="sum"><b>${d[0]}</b><b>${d[1]}</b><strong>${d[0] + d[1]}</strong>${note ? `<em>${esc(note)}</em>` : ''}</div>`);
    const [a, b, c] = [...m.querySelectorAll('b, strong')] as HTMLElement[]; gsap.set(c!, { scale: 0 }); const em = m.querySelector('em'); if (em) gsap.set(em, { opacity: 0, y: 14 });
    gsap.from([a!, b!], { scale: 0, duration: 0.2, ease: 'back.out(2)' }); await wait(0.38);
    gsap.to(a!, { x: '5.2rem', opacity: 0, duration: 0.16, ease: 'power2.in' }); await tween(b!, { x: '-5.2rem', opacity: 0, duration: 0.16, ease: 'power2.in' });
    if (em) gsap.to(em, { opacity: 1, y: 0, duration: 0.25, delay: 0.08, ease: 'power2.out' });
    await tween(c!, { scale: 1, duration: 0.3, ease: 'back.out(1.8)' }); await wait(note ? 0.55 : 0.28);
    // Angka mengecil bersama nampan yang turun, jadi tidak ditunggu.
    void tween([c!, ...(em ? [em] : [])], { scale: 0.3, opacity: 0, duration: 0.26, ease: 'power2.in' }).then(() => m.remove());
  }
  insetTitle(r: InsetRect, title: string, sub: string, tone = 'gold'): HTMLElement {
    const m = this.stage(`<div class="inset ${tone}" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px"><div>${sub ? `<small>${esc(sub)}</small>` : ''}<b>${esc(title)}</b></div></div>`);
    gsap.from(m.firstElementChild, { scale: 2.2, opacity: 0, rotation: 6, duration: 0.3, delay: 0.22, ease: 'back.out(1.6)' }); return m;
  }
  async card(s: GameState, p: number, deck: DeckId, id: number): Promise<void> {
    const card = CARDS[deck][id]!; const pl = s.players[p]!; const e = card.effect; const human = pl.kind === 'human' && this.mine(p);
    const text = cardText(e); const tone = e.type === 'collectEach' || e.type === 'jailFree' || (e.type === 'money' && e.amount > 0) ? 'up' : e.type === 'moveTo' ? 'flat' : 'down';
    const name = deck === 'dana' ? 'Dana Umum' : 'Kesempatan';
    const m = this.stage(`<div class="cardshow ${deck}"><div class="rays"></div><div class="flip"><div class="back">${name}</div><article><span class="owner">${this.face(pl.character)}${esc(pl.name)}</span><div class="pic" style="background-image:url(${artUrl(deck === 'dana' ? 2 : 7)})"><img src="${this.bodyShot(pl.character, tone === 'up' ? 'happy' : tone === 'down' ? 'shock' : 'idle')}" alt=""></div><h3>${esc(card.title)}</h3><p>${esc(card.story)}</p><strong class="${tone} ${text.length > 16 ? 'long' : ''}">${esc(text)}</strong></article></div>${human ? '<button class="btn gold big" data-act="ok">Oke</button>' : ''}</div>`);
    audio.sfx('card'); const flip = m.querySelector('.flip')!;
    gsap.from(m, { opacity: 0, duration: 0.2 }); await tween(flip, { startAt: { rotationY: 180, scale: 0.35, y: 160 }, rotationY: 360, scale: 1, y: 0, duration: 0.55, ease: 'back.out(1.1)' });
    if (human) await new Promise<void>((r) => { m.querySelector<HTMLButtonElement>('button')!.onclick = () => r(); }); else await wait(this.tv ? 3 : 1.5);
    await tween(m, { opacity: 0, duration: 0.18 }); m.remove();
  }
  /** Lembaran uang melengkung menurut `path`: [x awal, y awal, x lengkung, y lengkung, x akhir, y akhir]. */
  private async bills(host: HTMLElement, n: number, spread: number, path: (i: number) => number[], land: () => void = () => {}): Promise<void> {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fly = 0.7; const total = spread + fly;
    const list = Array.from({ length: n }, (_, i) => { const e = el(`<i class="bill k${i % 3}"></i>`); host.append(e); return { e, q: path(i), at: (i / n) * spread, r: Math.random() * 360, v: (Math.random() - 0.5) * 700, done: false }; });
    await tween({ t: 0 }, { t: total, duration: total, ease: 'none', onUpdate(this: gsap.core.Tween) {
      const now = this.progress() * total;
      for (const b of list) {
        if (b.done) continue;
        const raw = (now - b.at) / fly; if (raw <= 0) continue;
        if (raw >= 1) { b.done = true; b.e.remove(); land(); continue; }
        const t = raw * raw * (3 - 2 * raw); const u = 1 - t; const [ax, ay, cx, cy, bx, by] = b.q as [number, number, number, number, number, number];
        b.e.style.opacity = '1'; b.e.style.transform = `translate(${u * u * ax + 2 * u * t * cx + t * t * bx}px,${u * u * ay + 2 * u * t * cy + t * t * by}px) translate(-50%,-50%) rotate(${b.r + b.v * t}deg) scale(${0.55 + Math.sin(raw * Math.PI) * 0.6})`;
      }
    } });
    for (const b of list) b.e.remove();
  }
  private static mid(e: Element): [number, number] { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }
  /** Uang terbang dari kartu pembayar ke kartu penerima di atas layar. */
  async payFlight(from: number, to: number, n: number, tag: { label: string; amount: number } | null): Promise<void> {
    const [a, b] = [from, to].map((p) => this.hud.querySelector(`[data-p="${p}"] .purse`)); if (!a || !b) return;
    const [ax, ay] = UI.mid(a); const [bx, by] = UI.mid(b); const h = window.innerHeight;
    const m = this.stage(`<div class="flight">${tag ? `<div class="paid"><small>${esc(tag.label)}</small><b>${dollar(tag.amount)}</b></div>` : ''}</div>`);
    const paid = m.querySelector('.paid'); if (paid) gsap.from(paid, { scale: 0.3, opacity: 0, duration: 0.3, ease: 'back.out(2)' });
    const card = b.closest('.player')!; let k = 0;
    await this.bills(m, n, 0.25 + n * 0.018, () => [ax, ay, (ax + bx) / 2 + (Math.random() - 0.5) * 160, Math.max(ay, by) + h * (0.14 + Math.random() * 0.3), bx, by], () => {
      if (k++ % 4 === 0) { audio.sfx('coin'); gsap.fromTo(card.querySelector('.medal'), { scale: 1.12 }, { scale: 1, duration: 0.2 }); }
    });
    if (paid) { await wait(0.35); await tween(paid, { scale: 0.6, opacity: 0, duration: 0.15 }); }
    m.remove();
  }
  /** Sewa besar: pita selebar layar dengan uang mengalir; `huge` menambah hujan uang dan guncangan. */
  async ribbon(s: GameState, from: number, to: number, amount: number, label: string, huge: boolean): Promise<void> {
    const [a, b] = [s.players[from]!, s.players[to]!]; const c = (x: typeof a) => CHARS[x.character]!.color;
    const m = this.stage(`<div class="ribbon ${huge ? 'huge' : ''}"><div class="band"><div class="l" style="--c:${c(a)}">${this.face(a.character, 'shock')}<span>${esc(a.name)}</span></div><div class="mid"><small>${esc(label)}</small><b>${dollar(amount)}</b></div><div class="r" style="--c:${c(b)}">${this.face(b.character, 'happy')}<span>${esc(b.name)}</span></div></div></div>`);
    const out = m.querySelector('.mid b')!; const n = { v: amount };
    await tween(m.firstElementChild!, { startAt: { x: '-110vw' }, x: 0, duration: 0.35, ease: 'power3.out' }); await wait(0.4); audio.sfx('pay');
    const secs = huge ? 1.7 : 1; const [ax, ay] = UI.mid(m.querySelector('.l .face')!); const [bx, by] = UI.mid(m.querySelector('.r .face')!); const rich = m.querySelector('.r .face'); let k = 0;
    const near = (v: number, d: number) => v + (Math.random() - 0.5) * d;
    const flow = this.bills(m, huge ? 44 : 22, secs - 0.4, () => [near(ax, 90), near(ay, 90), near((ax + bx) / 2, 120), near(ay - innerHeight * 0.12, innerHeight * 0.5), near(bx, 60), near(by, 60)], () => { if (k++ % 5 === 0) { audio.sfx('coin'); gsap.fromTo(rich, { scale: 1.12 }, { scale: 1, duration: 0.2 }); } });
    const rain = huge ? this.bills(m, 36, secs - 0.4, () => { const x = Math.random() * innerWidth; return [x, -60, near(x, 200), innerHeight / 2, near(x, 200), innerHeight + 60]; }) : null;
    if (huge && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo(m.firstElementChild, { y: -7 }, { y: 7, duration: 0.05, repeat: 19, yoyo: true, clearProps: 'y' });
    await tween(n, { v: 0, duration: secs, ease: 'power1.in', onUpdate: () => { out.textContent = dollar(Math.round(n.v / 50) * 50); } }); await Promise.all([flow, rain]);
    await tween(m.firstElementChild!, { x: '110vw', duration: 0.28, ease: 'power3.in' }); m.remove();
  }

  // ── Dialog ──────────────────────────────────────────
  /** Musik, efek, dan suara penyebut giliran diatur sendiri-sendiri. */
  soundDialog(done: () => void): void {
    const rows: [keyof SoundPrefs, string, string][] = [['music', 'Musik', 'Lagu latar.'], ['sfx', 'Efek suara', 'Dadu, uang, bangunan, penjara, dan lainnya.'], ['voice', 'Suara penyebut giliran', audio.hasVoice ? 'Menyebut nama pemain yang mendapat giliran.' : 'Perangkat ini belum punya suara Bahasa Indonesia. Pasang lewat pengaturan bahasa atau ucapan perangkat.']];
    const d = this.dialog(`<h2>Suara</h2><div class="switches">${rows.map(([k, a, b]) => `<button role="switch" data-sound="${k}" aria-checked="${audio.prefs[k]}"><span><b>${a}</b><small>${b}</small></span><i></i></button>`).join('')}</div><button class="btn gold big" data-y>Selesai</button>`);
    d.querySelectorAll<HTMLElement>('[data-sound]').forEach((b) => { b.onclick = () => { const k = b.dataset.sound as keyof SoundPrefs; audio.set(k, !audio.prefs[k]); b.setAttribute('aria-checked', String(audio.prefs[k])); done(); if (k === 'voice' && audio.prefs.voice) audio.say('Suara giliran menyala'); }; });
    d.querySelector<HTMLButtonElement>('[data-y]')!.onclick = () => this.closeModal();
  }
  dialog(html: string): HTMLElement { this.modal.innerHTML = `<div class="veil"><section class="card dialog">${html}</section></div>`; gsap.from(this.modal.querySelector('.dialog'), { scale: 0.9, opacity: 0, duration: 0.18 }); const v = this.modal.firstElementChild as HTMLElement; v.onclick = (e) => { if (e.target === v) this.modal.innerHTML = ''; }; return v; }
  confirm(title: string, text: string, yes: string, go: () => void): void {
    const d = this.dialog(`<h2>${title}</h2><p>${text}</p><div class="row"><button class="btn big" data-n>Batal</button><button class="btn gold big" data-y>${yes}</button></div>`);
    d.querySelector<HTMLButtonElement>('[data-n]')!.onclick = () => { this.modal.innerHTML = ''; }; d.querySelector<HTMLButtonElement>('[data-y]')!.onclick = () => { this.modal.innerHTML = ''; go(); };
  }
  help(): void {
    const { fullGroup, lapFirst, trade } = this.rules;
    const lines = [
      'Lempar dadu, lalu jalan sesuai jumlahnya.',
      `${lapFirst ? 'Putaran pertama belum boleh membeli. Setelah lewat MULAI, tempat' : 'Tempat'} yang belum ada pemiliknya boleh kamu beli.`,
      'Kalau berhenti di tempat milik orang lain, kamu bayar sewa.',
      fullGroup ? 'Kalau semua kota dalam satu wilayah milikmu, bangun rumah supaya sewanya naik.' : 'Kalau berhenti lagi di kotamu sendiri, bangun 1 sampai 4 rumah. Kalau sudah 4 rumah, kunjungan berikutnya boleh jadi hotel.',
      'Di Parkir Bebas, pilih sendiri mau pergi ke petak mana.',
      `Dadu kembar berarti lempar sekali lagi. Kembar ${MAX_DOUBLES} kali berturut-turut langsung masuk penjara.`,
      'Setiap lewat atau berhenti di MULAI, kamu dapat $2.000.',
      ...(trade ? ['Sebelum melempar dadu, kamu boleh mengajak pemain lain bertukar.'] : []),
      'Di penjara, pilih bayar $500, pakai kartu, atau coba lempar angka kembar. Kalau gagal 3 kali, kamu keluar tanpa membayar dan langsung jalan.',
      'Bidak di dalam jeruji sedang dipenjara. Tanpa jeruji berarti hanya mampir.',
      'Kalau uangmu kurang, jual rumah atau tanah ke bank setengah harga.',
      `Yang uang dan asetnya habis kalah, dan di mode Cepat yang terkaya setelah ${QUICK_ROUNDS} ronde menang.`,
    ];
    const d = this.dialog(`<h2>Cara main</h2><ol class="help">${lines.map((x) => `<li>${x}</li>`).join('')}</ol><button class="btn gold big" data-y>Mengerti</button>`);
    d.querySelector<HTMLButtonElement>('[data-y]')!.onclick = () => { this.modal.innerHTML = ''; };
  }

  /** Tiga sakelar aturan rumah. */
  private rulesDialog(rules: HouseRules, save: () => void): void {
    const rows: [keyof HouseRules, string, string, string][] = [
      ['fullGroup', 'Wilayah lengkap dulu untuk membangun', 'Miliki semua kota dalam satu wilayah, lalu bangun sebelum melempar dadu.', 'Setiap berhenti lagi di kota sendiri, bangun 1–4 rumah. Hotel menyusul di kunjungan setelah 4 rumah.'],
      ['lapFirst', 'Putaran pertama belum boleh membeli', 'Setiap pemain mulai membeli di putaran keduanya, setelah melewati MULAI.', 'Boleh membeli sejak awal.'],
      ['trade', 'Boleh tukar antar pemain', 'Pemain boleh saling menukar properti dan uang.', 'Tidak ada tukar-menukar.'],
    ];
    const d = this.dialog(`<h2>Aturan rumah</h2><div class="switches">${rows.map(([k, label]) => `<button role="switch" data-rule="${k}"><span><b>${label}</b><small></small></span><i></i></button>`).join('')}</div><button class="btn gold big" data-y>Selesai</button>`);
    for (const [k, , on, off] of rows) {
      const b = d.querySelector<HTMLButtonElement>(`[data-rule=${k}]`)!;
      const paint = () => { b.setAttribute('aria-checked', String(rules[k])); b.querySelector('small')!.textContent = rules[k] ? on : off; };
      paint(); b.onclick = () => { rules[k] = !rules[k]; paint(); save(); };
    }
    d.querySelector<HTMLButtonElement>('[data-y]')!.onclick = () => { this.modal.innerHTML = ''; };
  }

  // ── Lobi ────────────────────────────────────────────
  lobby(opt: { seats: PlayerSetup[]; mode: Mode; rules: HouseRules; saveRules: () => void; saved: string | null; place: (n: number) => { x: number; y: number; w: number }[]; changed: () => void; start: () => void; resume: () => void; setMode: (m: Mode) => void }): void {
    const { seats } = opt; this.rules = opt.rules; const again = () => { opt.changed(); this.lobby(opt); };
    document.body.dataset.screen = 'lobby'; this.hud.innerHTML = ''; this.bar.innerHTML = ''; this.panel.innerHTML = ''; this.panel.className = '';
    const spots = opt.place(seats.length);
    const root = el(`<div class="lobby"><nav><button class="pill far" data-b="ways">${icon.prev}Ganti cara main</button>${installed ? '' : `<button class="pill" data-b="ipad">${icon.tablet}${onIPad ? 'Pasang di iPad' : 'Buka di iPad'}</button>`}<button class="pill" data-b="rules">Aturan</button><button data-b="help" aria-label="Bantuan">${icon.help}</button><button data-b="sound" aria-label="Suara">${audio.muted ? icon.mute : icon.sound}</button></nav>
      ${titleArt()}<p class="tagline">${TAGLINE}</p>
      ${seats.map((x, i) => `<button class="seat ${x.kind}" data-seat="${i}" style="left:${spots[i]!.x}px;top:${spots[i]!.y}px;width:${spots[i]!.w}px;--c:${CHARS[x.character]!.color}"><b>${esc(x.name)}</b><small>${x.kind === 'human' ? icon.person + '<span>Manusia</span>' : icon.robot + '<span>Komputer</span>'}</small></button>`).join('')}
      <div class="dock">${seats.length < 8 ? '<button class="mode add" data-add><b>+ Kursi</b><small>Sampai 8 pemain</small></button>' : ''}
        ${([['klasik', 'Klasik', 'Pemain terakhir menang', 39], ['cepat', 'Cepat', `Terkaya setelah ${QUICK_ROUNDS} ronde`, 35]] as const).map(([m, a, b, art]) => `<button class="mode ${opt.mode === m ? 'sel' : ''}" data-mode="${m}"><i style="background-image:url(${artUrl(art)})"></i><b>${a}</b><small>${b}</small></button>`).join('')}
        ${opt.saved ? `<button class="mode cont" data-resume><b>Lanjutkan</b><small>${esc(opt.saved)}</small></button>` : ''}
        <button class="play" data-start><b>Main</b><small>${seats.length} pemain</small></button></div></div>`);
    this.moment.innerHTML = ''; this.moment.append(root);
    root.querySelectorAll<HTMLElement>('[data-seat]').forEach((b) => { b.onclick = () => this.seatDialog(opt.seats, Number(b.dataset.seat), again); });
    root.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => { b.onclick = () => { opt.mode = b.dataset.mode as Mode; opt.setMode(opt.mode); again(); }; });
    root.querySelector<HTMLElement>('[data-add]')?.addEventListener('click', () => { const c = CHARS.findIndex((_, i) => !seats.some((x) => x.character === i)); seats.push({ character: c, name: CHARS[c]!.name, kind: 'ai' }); again(); });
    root.querySelector<HTMLElement>('[data-resume]')?.addEventListener('click', opt.resume); root.querySelector<HTMLElement>('[data-start]')!.onclick = () => { if (opt.saved) this.confirm('Mulai permainan baru?', 'Permainan yang tersimpan akan diganti.', 'Mulai baru', opt.start); else opt.start(); };
    root.querySelector<HTMLElement>('[data-b=rules]')!.onclick = () => this.rulesDialog(opt.rules, opt.saveRules);
    root.querySelector<HTMLElement>('[data-b=ipad]')?.addEventListener('click', () => { void ipadGuide().then((html) => { const d = this.dialog(html); d.querySelector<HTMLButtonElement>('[data-y]')!.onclick = () => { this.modal.innerHTML = ''; }; }); });
    root.querySelector<HTMLElement>('[data-b=help]')!.onclick = () => this.help(); const snd = root.querySelector<HTMLElement>('[data-b=sound]')!; snd.onclick = () => this.soundDialog(() => { snd.innerHTML = audio.muted ? icon.mute : icon.sound; });
    root.querySelector<HTMLElement>('[data-b=ways]')!.onclick = () => this.onWays();
  }
  private seatDialog(seats: PlayerSetup[], i: number, again: () => void): void {
    const x = seats[i]!; const free = CHARS.map((_, c) => c).filter((c) => c === x.character || !seats.some((y) => y.character === c));
    const d = this.dialog(`<div class="seat-edit"><img src="${this.bodyShot(x.character, 'happy')}" alt=""><div><label>Nama<input maxlength="12" value="${esc(x.name)}"></label><div class="row"><button class="btn ${x.kind === 'human' ? 'gold' : ''}" data-k="human"><i>${icon.person}</i>Manusia</button><button class="btn ${x.kind === 'ai' ? 'gold' : ''}" data-k="ai"><i>${icon.robot}</i>Komputer</button></div><small>Karakter: ${CHARS[x.character]!.role}</small><div class="chars">${free.map((c) => `<button class="${c === x.character ? 'sel' : ''}" data-c="${c}" aria-label="${CHARS[c]!.name}">${this.face(c)}</button>`).join('')}</div></div></div><div class="row">${seats.length > 2 ? '<button class="btn red" data-del>Hapus kursi</button>' : ''}<button class="btn gold" data-y>Selesai</button></div>`);
    const input = d.querySelector('input')!; const keep = () => { x.name = input.value.trim() || CHARS[x.character]!.name; };
    const redo = () => { again(); this.seatDialog(seats, i, again); };
    d.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => { b.onclick = () => { keep(); x.kind = b.dataset.k as 'human' | 'ai'; redo(); }; });
    d.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => { b.onclick = () => { keep(); const c = Number(b.dataset.c); if (CHARS.some((q) => q.name === x.name)) x.name = CHARS[c]!.name; x.character = c; redo(); }; });
    const del = d.querySelector<HTMLElement>('[data-del]'); if (del) del.onclick = () => { seats.splice(i, 1); this.modal.innerHTML = ''; again(); };
    const done = () => { keep(); this.modal.innerHTML = ''; again(); }; d.querySelector<HTMLElement>('[data-y]')!.onclick = done; d.onclick = (e) => { if (e.target === d) done(); };
  }
  winner(s: GameState, ranking: number[], again: (() => void) | null, home: () => void): void {
    this.clear(); document.body.dataset.screen = 'winner'; this.hud.innerHTML = ''; const w = s.players[ranking[0]!]!;
    const m = this.stage(`<div class="winner"><div class="title"><h1>${esc(w.name)} menang!</h1><p>Kekayaan ${dollar(wealth(s, w.id))} setelah ${s.round} ronde</p></div><ol>${ranking.map((id, i) => { const p = s.players[id]!; return `<li style="--c:${CHARS[p.character]!.color}"><b>${i + 1}</b>${this.face(p.character, i === 0 ? 'happy' : p.bankrupt ? 'sad' : 'open')}<span>${esc(p.name)}</span><em>${p.bankrupt ? 'Bangkrut' : dollar(wealth(s, id))}</em></li>`; }).join('')}</ol><div class="row"><button class="btn big" data-h>Ke lobi</button>${again ? '<button class="btn gold big" data-a>Main lagi</button>' : '<p class="hold">Pembuat ruang bisa memulai lagi</p>'}</div></div>`);
    gsap.from(m.querySelector('.title'), { y: -120, opacity: 0, duration: 0.6, ease: 'back.out(1.4)' }); gsap.from(m.querySelectorAll('li'), { x: 60, opacity: 0, stagger: 0.1, delay: 0.5, duration: 0.3 });
    if (again) m.querySelector<HTMLElement>('[data-a]')!.onclick = again; m.querySelector<HTMLElement>('[data-h]')!.onclick = home;
  }
}
