/** Dialog main jarak jauh: buat ruang, masuk dengan kode, dan ruang tunggu. */
import { PUBLIC_URL, TITLE } from '../config';
import { QUICK_ROUNDS } from '../engine/board';
import type { Mode } from '../engine/types';
import { CHARS } from '../game3d/theme';
import { cleanCode, validCode } from '../net/wire';
import { NAME_MAX, type RoomView } from '../net/room';
import { esc, icon } from './dom';
import { address, qrSvg } from './ipad';
import type { UI } from './ui';

export interface Me { name: string; character: number }
const PRIVATE = /^https?:\/\/(localhost|127\.|\[|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
/** Tautan undangan, dan apakah hanya bisa dibuka dari Wi-Fi yang sama. */
export async function invite(code: string, key: 'room' | 'hp' = 'room'): Promise<{ url: string; near: boolean } | null> {
  const base = PRIVATE.test(location.href) && PUBLIC_URL ? PUBLIC_URL : (await address())?.split('?')[0];
  return base ? { url: `${base}?${key}=${code}`, near: PRIVATE.test(base) } : null;
}

export class OnlineUI {
  constructor(private readonly ui: UI) {}

  /** Dialog yang hanya tertutup lewat tombolnya. */
  private box(html: string): HTMLElement { const d = this.ui.dialog(html); d.onclick = null; return d; }

  menu(me: Me, opt: { code: string; saved: string | null; create: (me: Me) => void; join: (me: Me, code: string) => void; resume: () => void }): void {
    const d = this.box(`<h2>Main jarak jauh</h2><p>Setiap pemain memakai perangkatnya sendiri, dari mana saja.</p>
      <div class="me"><label>Namamu<input data-name maxlength="${NAME_MAX}" autocomplete="off" value="${esc(me.name)}"></label><div class="chars">${CHARS.map((x, c) => `<button data-c="${c}" aria-label="${x.name}">${this.ui.face(c)}</button>`).join('')}</div></div>
      ${opt.saved ? `<button class="btn big resume" data-resume>Lanjutkan ruangmu<small>${esc(opt.saved)}</small></button>` : ''}
      <div class="doors"><div><h3>Mengajak teman</h3><button class="btn gold big" data-create>Buat ruang</button></div><div><h3>Punya kode?</h3><input data-code aria-label="Kode ruang" placeholder="KODE" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="9" value="${esc(opt.code)}"><button class="btn gold big" data-join>Masuk</button></div></div>
      <p class="warn" role="alert"></p><div class="row"><button class="btn" data-n>Tutup</button></div>`);
    const name = d.querySelector<HTMLInputElement>('[data-name]')!; const code = d.querySelector<HTMLInputElement>('[data-code]')!;
    const who = (): Me => ({ name: name.value.trim() || CHARS[me.character]!.name, character: me.character });
    const paint = () => d.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => b.classList.toggle('sel', Number(b.dataset.c) === me.character));
    paint(); d.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => { b.onclick = () => { if (CHARS.some((x) => x.name === name.value)) name.value = CHARS[Number(b.dataset.c)]!.name; me.character = Number(b.dataset.c); paint(); }; });
    const join = () => { const c = cleanCode(code.value); if (!validCode(c)) { this.warn('Kode terdiri dari 7 huruf atau angka. Periksa lagi.'); return; } opt.join(who(), c); };
    d.querySelector<HTMLElement>('[data-create]')!.onclick = () => opt.create(who()); d.querySelector<HTMLElement>('[data-join]')!.onclick = join;
    code.onkeydown = (e) => { if (e.key === 'Enter') join(); };
    d.querySelector<HTMLElement>('[data-resume]')?.addEventListener('click', opt.resume); d.querySelector<HTMLElement>('[data-n]')!.onclick = () => this.ui.closeModal();
  }
  /** Pembuka mode TV: iPad menjadi layar, HP menjadi pengendali. */
  tv(saved: string | null, on: { open: () => void; resume: () => void }): void {
    const d = this.box(`<h2>Main di TV</h2><p>Perangkat ini menjadi layar tontonan. Setiap pemain memakai HP-nya untuk mengocok dadu, membeli, dan melihat asetnya.</p>
      <ol class="help"><li>Sambungkan perangkat ini ke TV: pakai <b>Duplikasi Layar</b> (AirPlay) di Pusat Kontrol, atau kabel HDMI.</li><li>Tekan <b>Buka layar TV</b>. Kode QR akan muncul.</li><li>Setiap pemain memindai kode itu dengan kamera HP. Kalau semua sudah masuk, tekan <b>Mulai</b> di layar ini.</li></ol>
      <p class="near">Semua perangkat perlu internet. Biarkan layar ini terbuka selama bermain.</p>
      ${saved ? `<button class="btn big resume" data-resume>Lanjutkan permainan TV<small>${esc(saved)}</small></button>` : ''}
      <p class="warn" role="alert"></p><div class="row"><button class="btn big" data-n>Batal</button><button class="btn gold big" data-open>Buka layar TV</button></div>`);
    d.querySelector<HTMLElement>('[data-open]')!.onclick = on.open; d.querySelector<HTMLElement>('[data-resume]')?.addEventListener('click', on.resume); d.querySelector<HTMLElement>('[data-n]')!.onclick = () => this.ui.closeModal();
  }
  warn(text: string): void { const w = document.querySelector('#modal .warn'); if (w) w.textContent = text; else this.ui.toast(esc(text)); }

  busy(text: string, cancel: () => void): void { const d = this.box(`<h2>${esc(text)}</h2><div class="track"><i class="wait"></i></div><div class="row"><button class="btn" data-n>Batal</button></div>`); d.querySelector<HTMLElement>('[data-n]')!.onclick = cancel; }
  ended(why: string, home: () => void): void { const d = this.box(`<h2>Ruang ditutup</h2><p>${esc(why)}</p><div class="row"><button class="btn gold big" data-y>Ke lobi</button></div>`); d.querySelector<HTMLElement>('[data-y]')!.onclick = home; }

  private seats(v: RoomView, host: boolean): string {
    return `<ul class="crew">${v.seats.map((s, i) => `<li style="--c:${CHARS[s.character]!.color}">${this.ui.face(s.character)}<b>${esc(s.name)}</b><small>${i === v.you ? 'Kamu' : s.kind === 'ai' ? 'Komputer' : 'Sudah masuk'}</small>${host && i !== v.you ? `<button class="x" data-del="${i}" aria-label="Keluarkan ${esc(s.name)}">${icon.close}</button>` : ''}</li>`).join('')}</ul>`;
  }
  /** Ruang tunggu pembuat ruang. Kembalikan fungsi untuk menggambar ulang daftar pemain. */
  host(code: string, view: () => RoomView, on: { mode: (m: Mode) => void; ai: () => void; remove: (i: number) => void; start: () => void; cancel: () => void }): () => void {
    const d = this.box(`<h2>Ajak temanmu masuk</h2><div class="invite"><div class="qrbox"></div><div><small>Kode ruang</small><strong class="code">${code.slice(0, 4)} ${code.slice(4)}</strong><button class="btn" data-share disabled>Bagikan tautan</button></div></div><p class="near"></p><div data-live></div><div class="row"><button class="btn big" data-n>Batal</button><button class="btn gold big" data-y></button></div>`);
    void invite(code).then((x) => {
      const share = d.querySelector<HTMLButtonElement>('[data-share]')!; const near = d.querySelector('.near')!;
      if (!x) { near.textContent = 'Tautan tidak tersedia. Teman bisa membuka gamenya sendiri, lalu memasukkan kode ini.'; return; }
      d.querySelector('.qrbox')!.innerHTML = qrSvg(x.url); share.disabled = false;
      if (x.near) near.textContent = 'Tautan ini hanya terbuka di Wi-Fi yang sama. Untuk teman dari jauh, game perlu ditaruh di internet dulu.';
      share.onclick = async () => {
        const text = `Main ${TITLE} bareng! Kode ruang: ${code}`;
        try { if (navigator.share) await navigator.share({ title: TITLE, text, url: x.url }); else { await navigator.clipboard.writeText(`${text}\n${x.url}`); share.textContent = 'Tautan tersalin'; } } catch (e) { if ((e as Error).name !== 'AbortError') near.textContent = x.url; }
      };
    });
    const live = d.querySelector<HTMLElement>('[data-live]')!; const go = d.querySelector<HTMLButtonElement>('[data-y]')!;
    const paint = () => {
      const v = view(); const n = v.seats.length;
      live.innerHTML = `${this.seats(v, true)}<div class="row tools"><button class="btn" data-ai ${n > 7 ? 'disabled' : ''}><i>${icon.robot}</i>Tambah komputer</button>${([['klasik', 'Klasik'], ['cepat', `Cepat, ${QUICK_ROUNDS} ronde`]] as const).map(([m, t]) => `<button class="btn ${v.mode === m ? 'gold' : ''}" data-m="${m}" aria-pressed="${v.mode === m}">${t}</button>`).join('')}</div>`;
      live.querySelector<HTMLElement>('[data-ai]')!.onclick = on.ai; live.querySelectorAll<HTMLElement>('[data-m]').forEach((b) => { b.onclick = () => on.mode(b.dataset.m as Mode); });
      live.querySelectorAll<HTMLElement>('[data-del]').forEach((b) => { b.onclick = () => on.remove(Number(b.dataset.del)); });
      go.disabled = n < 2; go.innerHTML = n < 2 ? 'Menunggu teman…' : `Mulai<small>${n} pemain</small>`;
    };
    go.onclick = on.start; d.querySelector<HTMLElement>('[data-n]')!.onclick = on.cancel; paint();
    return paint;
  }
  guest(code: string, view: () => RoomView | null, leave: () => void): () => void {
    const d = this.box(`<h2>Ruang ${code.slice(0, 4)} ${code.slice(4)}</h2><p data-say></p><div data-live></div><div class="row"><button class="btn big" data-n>Keluar</button></div>`);
    d.querySelector<HTMLElement>('[data-n]')!.onclick = leave;
    const paint = () => { const v = view(); d.querySelector('[data-say]')!.textContent = v ? `Kamu sudah masuk. Permainan ${v.mode === 'cepat' ? 'Cepat' : 'Klasik'} dimulai oleh pembuat ruang.` : 'Mencari pembuat ruang…'; d.querySelector('[data-live]')!.innerHTML = v ? this.seats(v, false) : '<div class="track"><i class="wait"></i></div>'; };
    paint(); return paint;
  }
}
