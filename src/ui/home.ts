/** Layar pembuka: tiga kartu pos untuk memilih cara main, dengan para tokoh berdiri di belakangnya. */
import gsap from 'gsap';
import { audio } from '../audio/audio';
import { CHARS } from '../game3d/theme';
import { el, esc, icon } from './dom';
import { titleArt, type UI } from './ui';

export type Way = 'tv' | 'table' | 'remote';
/** Keterangan permainan yang tersimpan untuk tiap cara main; null bila tidak ada. */
export type Saves = Record<Way, string | null>;

const BOARD = '<img class="board" src="./assets/papan.webp" alt="">';

export function showHome(ui: UI, saves: Saves, choose: (w: Way) => void): void {
  const who = (c: number, cls = '') => `<span class="${cls}" style="--c:${CHARS[c]!.color}">${ui.face(c, 'happy')}</span>`;
  const art: Record<Way, string> = {
    tv: `<div class="tvset">${BOARD}</div><div class="phones">${[0, 1, 2].map((c) => who(c, 'phone')).join('')}</div>`,
    table: `<div class="pad">${BOARD}</div>${[3, 4, 5, 6].map((c, i) => who(c, `guest g${i}`)).join('')}`,
    remote: `<svg class="route" viewBox="0 0 200 100" aria-hidden="true"><path d="M34 62C60 4 140 4 166 62"/><g transform="translate(100 18.500)"><path d="M13 0c0-1.700-2-2.600-4.500-2.600H3.500L-2.500-11h-3.300l2.600 8.400h-5L-10.500-5.800h-2.300l1.300 5.800-1.300 5.800h2.300l2.300-3.200h5L-5.800 11h3.300l6-8.400h5C11 2.600 13 1.700 13 0Z"/></g></svg>${[7, 0].map((c, i) => `<div class="house f${i}">${BOARD}${who(c)}</div>`).join('')}`,
  };
  const card = (w: Way, title: string, text: string) => `<button class="post ${w}" data-b="${w}"><span class="art" aria-hidden="true">${art[w]}</span><span class="say"><b>${title}</b><small>${text}</small>${saves[w] ? `<em>Tersimpan: ${esc(saves[w]!)}</em>` : ''}</span></button>`;
  ui.clear(); document.body.dataset.screen = 'home'; document.getElementById('hud')!.innerHTML = '';
  const root = el(`<div class="lobby home"><nav><button data-b="help" aria-label="Bantuan">${icon.help}</button><button data-b="sound" aria-label="Suara">${audio.muted ? icon.mute : icon.sound}</button></nav>
    ${titleArt()}<p class="tagline">Mau main di mana?</p>
    <div class="posts">${card('tv', 'Main di TV', 'Papan di TV, dadu di HP masing-masing')}${card('table', 'Main di satu device', 'Satu layar di meja, main bergantian')}${card('remote', 'Main jarak jauh', 'Beda rumah, satu papan lewat internet')}</div></div>`);
  document.getElementById('moment')!.replaceChildren(root);
  for (const w of ['tv', 'table', 'remote'] as const) root.querySelector<HTMLElement>(`[data-b=${w}]`)!.onclick = () => { audio.sfx('card'); choose(w); };
  root.querySelector<HTMLElement>('[data-b=help]')!.onclick = () => ui.help();
  const snd = root.querySelector<HTMLElement>('[data-b=sound]')!; snd.onclick = () => ui.soundDialog(() => { snd.innerHTML = audio.muted ? icon.mute : icon.sound; });
  // Sekali saat dibuka: kartu dibagikan ke meja satu per satu.
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) gsap.from(root.querySelectorAll('.post'), { y: '70vh', rotation: (i: number) => [-14, 6, 16][i]!, duration: 0.6, stagger: 0.09, ease: 'back.out(1.1)', clearProps: 'transform' });
}
