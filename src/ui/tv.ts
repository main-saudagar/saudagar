/** Layar TV: hanya untuk ditonton selama permainan berjalan. Ruang tunggu dengan kode QR dan tombol Mulai, dan tombol keluar yang muncul saat layar disentuh. */
import { audio } from '../audio/audio';
import { QUICK_ROUNDS } from '../engine/board';
import { CHARS } from '../game3d/theme';
import type { RoomView } from '../net/room';
import { el, esc, icon } from './dom';
import { qrSvg } from './ipad';
import { invite } from './online';
import type { UI } from './ui';

export class TvUI {
  private nav: HTMLElement | null = null;
  private code = '';
  private timer = 0;
  constructor(private readonly ui: UI) {}

  open(code: string, leave: () => void): void {
    this.close(); this.code = code; this.ui.tv = true; document.documentElement.dataset.tv = '';
    this.nav = el(`<nav class="tvnav"><span>Kode ruang <b>${code.slice(0, 4)} ${code.slice(4)}</b></span><button data-s aria-label="Suara">${icon.sound}</button><button data-h aria-label="Keluar dari layar TV">${icon.home}</button></nav>`);
    this.ui.root.append(this.nav);
    this.nav.querySelector<HTMLElement>('[data-s]')!.onclick = () => this.ui.soundDialog(() => {});
    this.nav.querySelector<HTMLElement>('[data-h]')!.onclick = () => this.ui.confirm('Tutup layar TV?', 'Semua HP akan terputus. Permainan yang sudah dimulai tersimpan dan bisa dilanjutkan lewat Main di TV.', 'Tutup', leave);
    window.addEventListener('pointerdown', this.touch, true);
  }
  /** Sentuhan memunculkan kode ruang dan tombol keluar selama beberapa detik. */
  private readonly touch = (): void => { audio.unlock(); const n = this.nav; if (!n) return; n.classList.add('on'); clearTimeout(this.timer); this.timer = window.setTimeout(() => n.classList.remove('on'), 5000); };
  close(): void { window.removeEventListener('pointerdown', this.touch, true); clearTimeout(this.timer); this.nav?.remove(); this.nav = null; this.ui.tv = false; delete document.documentElement.dataset.tv; }

  /** Kembalikan fungsi untuk menggambar ulang daftar pemain. */
  wait(code: string, view: () => RoomView, start: () => void): () => void {
    const m = el(`<div class="tvwait"><section class="join"><h2>Pindai dengan HP</h2><div class="qrbox"></div><small>atau masukkan kode</small><strong class="code">${code.slice(0, 4)} ${code.slice(4)}</strong><p class="url"></p></section><section class="who-in"><h2></h2><ul></ul><p data-say></p><button class="btn gold big" data-start></button></section></div>`);
    this.ui.root.querySelector('#moment')!.replaceChildren(m);
    void invite(code, 'hp').then((x) => { if (!x || this.code !== code) return; m.querySelector('.qrbox')!.innerHTML = qrSvg(x.url); m.querySelector('.url')!.textContent = x.url.replace(/^https?:\/\//, '').replace(/=.*/, ''); });
    const go = m.querySelector<HTMLButtonElement>('[data-start]')!; go.onclick = start;
    const paint = () => {
      const v = view(); const n = v.seats.length; const lead = v.seats[v.lead];
      m.querySelector('.who-in h2')!.textContent = n ? `${n} pemain sudah masuk` : 'Menunggu pemain…';
      m.querySelector('ul')!.innerHTML = v.seats.map((s, i) => `<li style="--c:${CHARS[s.character]!.color}">${this.ui.face(s.character, 'happy')}<b>${esc(s.name)}</b><small>${s.kind === 'ai' ? 'Komputer' : i === v.lead ? 'Pemimpin ruang' : 'Siap'}</small></li>`).join('');
      m.querySelector('[data-say]')!.textContent = `${v.mode === 'cepat' ? `Mode Cepat, ${QUICK_ROUNDS} ronde` : 'Mode Klasik, sampai tersisa satu pemain'}. ${!lead ? 'HP pertama yang masuk memilih mode dan aturan.' : `${lead.name} mengatur ruang lewat HP.`}`;
      go.disabled = n < 2; go.innerHTML = n < 2 ? 'Butuh minimal 2 pemain' : `Mulai<small>${n} pemain</small>`;
    };
    paint(); return paint;
  }
}
