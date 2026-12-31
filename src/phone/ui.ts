/** Tampilan HP: selalu mendatar, tanpa 3D. Panel keputusannya memakai UI yang sama dengan permainan biasa. */
import { audio } from '../audio/audio';
import { BOARD, PARKING_TILE, QUICK_ROUNDS, SALARY, prop } from '../engine/board';
import { dollar, signed } from '../engine/format';
import { ownedBy, rentOf, wealth, whyNotTravel } from '../engine/rules';
import type { GameState, HouseRules } from '../engine/types';
import { CHARS } from '../game3d/theme';
import { stripColor } from '../game3d/tileArt';
import { NAME_MAX, type Lead, type RoomView } from '../net/room';
import { el, esc, icon } from '../ui/dom';
import { UI, type Portraits, type Reply } from '../ui/ui';

export interface Me { name: string; character: number }
const RULES: [keyof HouseRules, string][] = [['lapFirst', 'Putaran pertama belum boleh membeli'], ['fullGroup', 'Wilayah lengkap dulu untuk membangun'], ['trade', 'Boleh tukar antar pemain']];

export class PhoneUI extends UI {
  private readonly side = el('<aside id="me"></aside>');
  private readonly pane = el('<main id="pane"></main>');
  private readonly page = el('<div id="page"></div>');
  private s: GameState | null = null;
  private seat = -1;
  private money: number | null = null;
  /** Menyalakan sensor gerak; null bila sudah menyala atau tidak ada. */
  onMotion: (() => void) | null = null;

  constructor() {
    super(); this.remote = true; this.mine = (p) => p === this.seat;
    const at = (c: number, m: string) => new URL(`./assets/faces/${c}-${m}.webp`, document.baseURI).href;
    this.portraits = Object.fromEntries((['open', 'happy', 'shock', 'sad'] as const).map((m) => [m, CHARS.map((_, c) => at(c, m))])) as unknown as Portraits;
    this.root.prepend(this.page, this.side, this.pane);
  }
  private screen(kind: 'join' | 'play'): void { document.documentElement.dataset.phone = kind; document.body.dataset.screen = `phone-${kind}`; if (kind === 'play') this.page.innerHTML = ''; else { this.clear(); this.closeDrawer(); this.side.innerHTML = this.pane.innerHTML = ''; this.s = null; this.money = null; } }

  // ── Masuk dan ruang tunggu ───────────────────────────
  join(me: Me, code: string, go: (me: Me, code: string) => void): void {
    this.screen('join');
    this.page.innerHTML = `<section><h1>Masuk sebagai siapa?</h1><label>Namamu<input data-name maxlength="${NAME_MAX}" autocomplete="off" value="${esc(me.name)}"></label>
      <div class="chars">${CHARS.map((x, c) => `<button data-c="${c}" aria-label="${x.name}">${this.face(c)}</button>`).join('')}</div>
      <label>Kode di layar TV<input data-code autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="9" value="${esc(code)}"></label>
      <p class="warn" role="alert"></p><button class="btn gold big" data-join>Masuk</button><p class="hint">Selama bermain, pegang HP mendatar.</p></section>`;
    const q = <T extends HTMLElement>(x: string) => this.page.querySelector<T>(x)!; const name = q<HTMLInputElement>('[data-name]');
    const paint = () => this.page.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => { b.classList.toggle('sel', Number(b.dataset.c) === me.character); b.setAttribute('aria-pressed', String(Number(b.dataset.c) === me.character)); });
    paint(); this.page.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => { b.onclick = () => { const c = Number(b.dataset.c); if (CHARS.some((x) => x.name === name.value)) name.value = CHARS[c]!.name; me.character = c; paint(); }; });
    q('[data-join]').onclick = () => go({ name: name.value.trim() || CHARS[me.character]!.name, character: me.character }, q<HTMLInputElement>('[data-code]').value);
  }
  problem(text: string): void { const w = this.page.querySelector('.warn'); if (w) w.textContent = text; }
  busy(text: string, cancel: () => void): void { this.screen('join'); this.page.innerHTML = `<section><h1>${esc(text)}</h1><div class="track"><i class="wait"></i></div><button class="btn big" data-n>Batal</button></section>`; this.page.querySelector<HTMLElement>('[data-n]')!.onclick = cancel; }
  /** Ruang tunggu. Pemimpin mendapat tombol pengaturan; yang lain hanya melihat. */
  room(v: RoomView, on: { lead: (c: Lead) => void; leave: () => void }): void {
    const boss = v.lead === v.you; const n = v.seats.length; const y = this.page.scrollTop;
    this.screen('join');
    this.page.innerHTML = `<section><h1>${boss ? 'Kamu pemimpin ruang' : 'Kamu sudah masuk'}</h1>
      <ul class="crew">${v.seats.map((s, i) => `<li style="--c:${CHARS[s.character]!.color}">${this.face(s.character)}<b>${esc(s.name)}</b><small>${i === v.you ? 'Kamu' : s.kind === 'ai' ? 'Komputer' : i === v.lead ? 'Pemimpin ruang' : 'Siap'}</small>${boss && i !== v.you ? `<button class="x" data-del="${i}" aria-label="Keluarkan ${esc(s.name)}">${icon.close}</button>` : ''}</li>`).join('')}</ul>
      ${boss ? `<button class="btn" data-ai ${n > 7 ? 'disabled' : ''}><i>${icon.robot}</i>Tambah komputer</button>
        <div class="row">${([['klasik', 'Klasik', 'Sampai tersisa satu'], ['cepat', 'Cepat', `${QUICK_ROUNDS} ronde`]] as const).map(([m, t, d]) => `<button class="btn ${v.mode === m ? 'gold' : ''}" data-m="${m}" aria-pressed="${v.mode === m}">${t}<small>${d}</small></button>`).join('')}</div>
        <div class="switches">${RULES.map(([k, t]) => `<button role="switch" data-rule="${k}" aria-checked="${v.rules[k]}"><span><b>${t}</b></span><i></i></button>`).join('')}</div>` : ''}
      <p>${n < 2 ? 'Butuh minimal 2 pemain.' : 'Kalau semua sudah siap, tekan <b>Mulai</b> di iPad.'}</p>
      <button class="btn" data-leave>Keluar</button></section>`;
    this.page.scrollTop = y; const all = (q: string, f: (b: HTMLElement) => void) => this.page.querySelectorAll<HTMLElement>(q).forEach((b) => { b.onclick = () => f(b); });
    all('[data-ai]', () => on.lead({ k: 'ai' })); all('[data-m]', (b) => on.lead({ k: 'mode', mode: b.dataset.m as 'klasik' | 'cepat' })); all('[data-del]', (b) => on.lead({ k: 'remove', seat: Number(b.dataset.del) }));
    all('[data-rule]', (b) => { const rule = b.dataset.rule as keyof HouseRules; on.lead({ k: 'rule', rule, on: !v.rules[rule] }); }); all('[data-leave]', on.leave);
  }

  // ── Saat bermain ─────────────────────────────────────
  /** Kartu diri di kiri: uang, letak, dan pintu ke aset serta pemain lain. */
  status(s: GameState, seat: number): void {
    if (document.documentElement.dataset.phone !== 'play') this.screen('play');
    this.s = s; this.seat = seat; const x = s.players[seat]!; const color = CHARS[x.character]!.color; const diff = this.money === null ? 0 : x.cash - this.money; this.money = x.cash;
    this.side.style.setProperty('--c', color); this.root.style.setProperty('--turn', color);
    this.side.innerHTML = `<div class="id">${this.face(x.character, x.bankrupt || x.inJail ? 'sad' : 'open')}<div><span>${esc(x.name)}</span><strong style="--n:${dollar(x.cash).length}">${dollar(x.cash)}</strong></div></div>
      ${x.bankrupt ? '<p class="bad">Kamu bangkrut</p>' : x.inJail ? `<p class="bad">Di penjara${x.jailTurns ? `, gagal ${x.jailTurns} dari 3` : ''}</p>` : `<p>Kamu di <b>${BOARD[x.pos]!.name}</b></p>`}
      <div class="keys"><button class="btn" data-go="aset"><i>${icon.bag}</i>Asetku<em>${ownedBy(s, seat).length}</em></button><button class="btn" data-go="pemain"><i>${icon.person}</i>Pemain lain</button><button class="btn" data-go="menu"><i>${icon.menu}</i>Menu</button></div>`;
    if (diff) { const f = el(`<b class="gain ${diff > 0 ? 'up' : 'down'}">${signed(diff)}</b>`); f.onanimationend = () => f.remove(); this.side.append(f); }
    this.side.querySelector<HTMLElement>('[data-go=aset]')!.onclick = () => { if (this.drawerTab) this.closeDrawer(); else { this.drawerTab = 'aset'; this.assets(); } };
    this.side.querySelector<HTMLElement>('[data-go=pemain]')!.onclick = () => this.rivals(); this.side.querySelector<HTMLElement>('[data-go=menu]')!.onclick = () => this.menu();
    if (this.managing && !this.root.classList.contains('asking')) { if (this.drawerTab === 'aset') this.assets(); else this.rivals(); }
  }
  override get managing(): boolean { return this.root.classList.contains('drawer-open'); }
  private assets(): void {
    const s = this.s!; this.renderDrawer(s, this.seat, (a) => this.reply(a)); const box = this.drawer.querySelector('.scroll');
    if (box && !box.childElementCount) box.innerHTML = '<p class="empty">Belum punya properti.</p>';
  }
  /** Uang, kekayaan, dan properti semua pemain. */
  private rivals(): void {
    const s = this.s!; const y = this.drawer.querySelector('.scroll')?.scrollTop ?? 0; const open = new Set([...this.drawer.querySelectorAll<HTMLElement>('details[open]')].map((d) => d.dataset.p));
    this.closeDrawer(); this.root.classList.add('drawer-open');
    const list = s.order.map((id) => s.players[id]!).filter((p) => p.id !== this.seat);
    this.drawer.innerHTML = `<section class="sheet" style="--c:var(--ink)"><header><div><h3>Pemain lain</h3></div><button class="x" aria-label="Tutup">${icon.close}</button></header><div class="scroll">${list.map((p) => { const own = ownedBy(s, p.id); return `<details data-p="${p.id}" ${open.has(String(p.id)) ? 'open' : ''} style="--c:${CHARS[p.character]!.color}"><summary>${this.face(p.character, p.bankrupt ? 'sad' : 'open')}<div><b>${esc(p.name)}</b><small>${p.bankrupt ? 'Bangkrut' : `Kekayaan ${dollar(wealth(s, p.id))}, ${own.length} properti${p.inJail ? ', di penjara' : ''}`}</small></div><strong>${dollar(p.cash)}</strong></summary><ul>${own.map((t) => `<li style="--c:${stripColor(t)}"><b>${prop(t).name}</b><span>${s.holdings[t]!.houses === 5 ? icon.hotel : icon.house.repeat(s.holdings[t]!.houses)}</span><small>Sewa ${prop(t).kind === 'utility' ? `dadu × ${dollar(rentOf(s, t, 1))}` : dollar(rentOf(s, t))}</small></li>`).join('') || '<li>Belum punya properti</li>'}</ul></details>`; }).join('')}</div></section>`;
    this.drawer.querySelector<HTMLButtonElement>('.x')!.onclick = () => this.closeDrawer(); this.drawer.querySelector('.scroll')!.scrollTop = y;
  }
  onLeave: () => void = () => {};
  private menu(): void {
    const motion = this.onMotion;
    const d = this.dialog(`<h2>Menu</h2><div class="switches"><button role="switch" data-sfx aria-checked="${audio.prefs.sfx}"><span><b>Bunyi di HP ini</b></span><i></i></button></div><div class="menu">${motion ? '<button class="btn" data-motion>Kocok dengan gerakan HP</button>' : ''}<button class="btn" data-help>Cara main</button><button class="btn" data-out>Keluar dari ruang</button><button class="btn gold" data-y>Tutup</button></div>`);
    const q = (x: string) => d.querySelector<HTMLElement>(x);
    q('[data-sfx]')!.onclick = () => { audio.set('sfx', !audio.prefs.sfx); q('[data-sfx]')!.setAttribute('aria-checked', String(audio.prefs.sfx)); };
    if (motion) q('[data-motion]')!.onclick = () => { this.closeModal(); motion(); };
    q('[data-help]')!.onclick = () => this.help(); q('[data-y]')!.onclick = () => this.closeModal();
    q('[data-out]')!.onclick = () => this.confirm('Keluar dari ruang?', 'Untuk kembali, buka lagi halaman ini dengan nama yang sama.', 'Keluar', () => this.onLeave());
  }
  /** Bukan giliranmu: layar gelap dengan siapa yang sedang main, supaya mata tetap ke TV. */
  idle(s: GameState, title: string, text: string, who: number | null, act: { label: string; go: () => void } | null = null): void {
    this.rulesNow(s); const p = who === null ? null : s.players[who]!;
    this.pane.innerHTML = `<div class="now">${p ? this.face(p.character) : ''}<div><b>${esc(title)}</b><small>${esc(text)}</small></div></div>${act ? `<button class="btn gold big" data-act="idle">${esc(act.label)}</button>` : ''}
      <ol>${s.order.map((id) => s.players[id]!).map((x) => `<li class="${x.id === who ? 'on' : ''} ${x.bankrupt ? 'out' : ''}" style="--c:${CHARS[x.character]!.color}">${this.face(x.character)}<b>${esc(x.name)}</b><span>${x.bankrupt ? 'Bangkrut' : dollar(x.cash)}</span>${x.inJail ? '<em>Penjara</em>' : ''}</li>`).join('')}</ol>`;
    if (act) this.pane.querySelector<HTMLElement>('[data-act=idle]')!.onclick = act.go;
  }
  private rulesNow(s: GameState): void { this.rules = s.rules; }
  /** Dadu di tangan: dua dadu bergoyang sampai dilepas. */
  holding(on: boolean, loose = false): void {
    this.pane.querySelector('.shake')?.remove(); this.bar.classList.toggle('held', on); this.root.classList.toggle('shaking', on);
    if (on) this.pane.append(el(`<div class="shake"><i>${icon.dice}</i><i>${icon.dice}</i><b>${loose ? 'Berhenti mengocok untuk melempar' : 'Lepas untuk melempar'}</b></div>`));
  }
  /** Tidak ada panel, laci, atau dialog yang menutupi tombol dadu. */
  get clearForDice(): boolean { return !this.root.classList.contains('drawer-open') && !this.modal.childElementCount; }

  /** Di HP tidak ada papan untuk diketuk: tujuan dipilih dari daftar. */
  protected override askTravel(s: GameState, p: number, reply: Reply): void {
    this.bar.innerHTML = ''; const stops = BOARD.map((_, i) => (PARKING_TILE + i) % 40).filter((t) => !whyNotTravel(s, p, t)); let at = 0;
    const c = this.show(`<section class="card travel"><h2>Mau pergi ke mana?</h2><div class="scroll">${stops.map((t) => `<button class="chip" data-stop="${t}" style="--c:${t % 10 ? stripColor(t) : 'var(--ink)'}">${BOARD[t]!.name}<small>${this.outcome(s, p, t)}${t > 0 && t < PARKING_TILE ? `, lewat MULAI ${signed(SALARY)}` : ''}</small></button>`).join('')}</div><div class="row"><button class="btn big" data-act="skip">Tetap di sini</button><button class="btn gold big" data-act="travel"></button></div></section>`, 'center');
    const paint = () => { c.querySelectorAll<HTMLElement>('[data-stop]').forEach((b) => { const on = Number(b.dataset.stop) === at; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on)); }); c.querySelector('[data-act=travel]')!.textContent = at === 10 ? 'Mampir ke penjara' : `Ke ${BOARD[at]!.name}`; };
    paint(); c.querySelectorAll<HTMLElement>('[data-stop]').forEach((b) => { b.onclick = () => { at = Number(b.dataset.stop); paint(); }; });
    c.querySelector<HTMLElement>('[data-act=travel]')!.onclick = () => reply({ type: 'TRAVEL', tile: at }); c.querySelector<HTMLElement>('[data-act=skip]')!.onclick = () => reply({ type: 'DECLINE' }); this.enter(c);
  }
}
