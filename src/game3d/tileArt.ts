/** Muka ubin, kartu, dan panel. Kanvas logis lebar 100. */
import { BOARD, isProperty } from '../engine/board';
import { dollar } from '../engine/format';
import { CITY_ART } from './cityArt';
import { INK, curve, disc, path, rays, rect, sky, water, cloud, type Ctx, type Scene } from './draw';
import { GROUP_COLOR, SHORT } from './theme';

const FONT = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const SCENES: Record<number | string, Scene> = {
  ...CITY_ART,
  2(c, h) { // Dana Umum: celengan ayam
    rays(c, h, '#ffa928', '#ffc75a'); const y = h / 2 + 6;
    curve(c, `M22 ${y - 6} q-16 -12 -9 -24 q10 2 15 14`, '#2f9a6a'); curve(c, `M24 ${y - 2} q-18 -4 -16 -18 q12 0 19 9`, '#2b62d9');
    disc(c, 47, y, 26, '#ec5a35', 2, 20); disc(c, 70, y - 18, 12, '#ec5a35', 2); curve(c, `M56 ${y - 12} L62 ${y - 4} L74 ${y - 7}`, '#ec5a35', 0);
    curve(c, `M62 ${y - 28} q1 -8 6 -4 q3 -7 7 -1 q6 -3 5 5Z`, '#c81f3a'); path(c, [81, y - 20, 91, y - 16, 81, y - 13], '#ffd24a'); disc(c, 73, y - 20, 2.2, INK, 0); curve(c, `M34 ${y - 3} q12 14 24 0 q-4 -9 -24 0Z`, '#ff8a4a');
    rect(c, 40, y - 21, 13, 3.4, INK, 0); disc(c, 46, y - 31, 7, '#ffd84d'); path(c, [38, y + 18, 35, y + 26, 43, y + 26, 42, y + 19], '#f5a623', 1.4); path(c, [53, y + 18, 52, y + 26, 60, y + 26, 57, y + 18], '#f5a623', 1.4);
  },
  4(c, h) { // Pajak: lembar tagihan dan cap
    rays(c, h, '#a98be8', '#bba2f0'); const y = h / 2; c.save(); c.translate(48, y); c.rotate(-0.12);
    rect(c, -21, -27, 42, 54, '#fffaf0', 2); rect(c, -21, -27, 42, 11, '#6a4fc0', 2); for (let i = 0; i < 4; i++) rect(c, -15, -10 + i * 7, i === 3 ? 16 : 30, 2.6, '#c9bcdf', 0);
    c.restore(); disc(c, 66, y + 14, 12, '#e0304a', 2); disc(c, 66, y + 14, 8, '#ff7a86', 1); path(c, [61, y + 14, 65, y + 18, 72, y + 10], '#00000000', 0, false);
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(61.5, y + 14); c.lineTo(65, y + 18); c.lineTo(71, y + 10); c.stroke(); disc(c, 24, y + 22, 7, '#ffd84d'); disc(c, 32, y + 25, 7, '#ffc93a');
  },
  5(c, h) { // Pelabuhan
    sky(c, h, '#ff9a56', '#ffe3a1'); disc(c, 74, h - 34, 13, '#fff0b0', 0); water(c, h - 20, h, '#1c78a8');
    c.strokeStyle = INK; path(c, [10, h - 20, 10, h - 62, 14, h - 62, 14, h - 20], '#ffcf33'); path(c, [6, h - 58, 44, h - 58, 44, h - 54, 6, h - 54], '#ffcf33'); rect(c, 37, h - 54, 1.2, 10, INK, 0);
    for (const [x, y, f] of [[37, h - 38, '#e0304a'], [50, h - 38, '#2b83d6'], [63, h - 38, '#2f9a4a'], [43, h - 47, '#f5be3b'], [56, h - 47, '#8a4bd6']] as const) rect(c, x, y, 13, 9, f);
    rect(c, 77, h - 47, 12, 18, '#ffffff'); rect(c, 79, h - 44, 8, 4, '#77d3f7', 1); rect(c, 80, h - 54, 6, 7, '#e0304a'); path(c, [27, h - 29, 96, h - 29, 89, h - 11, 36, h - 11], '#c8323e', 2); rect(c, 31, h - 24, 61, 3, '#ffffff', 0);
  },
  7(c, h) { // Kesempatan: kompas
    rays(c, h, '#2f8fe8', '#55aef5'); const y = h / 2; const r = Math.min(33, h / 2 - 4); disc(c, 50, y, r, '#f5be3b', 2.2); disc(c, 50, y, r * 0.8, '#fff6e0', 1.6);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const q = i % 2 ? r * 0.4 : r * 0.72; path(c, [50 + Math.sin(a) * q, y - Math.cos(a) * q, 50 + Math.sin(a + 0.4) * r * 0.2, y - Math.cos(a + 0.4) * r * 0.2, 50 + Math.sin(a - 0.4) * r * 0.2, y - Math.cos(a - 0.4) * r * 0.2], i === 0 ? '#e0304a' : i % 2 ? '#8fb6d8' : '#27406f', 1.1); } disc(c, 50, y, r * 0.13, '#f5be3b', 1.3);
  },
  plane(c, h) { sky(c, h, '#3fa9f5', '#d5f1ff'); cloud(c, 22, h - 16, 1.4); cloud(c, 82, 18, 1); c.save(); c.translate(50, h / 2); c.rotate(-0.25); curve(c, 'M-36 0 q2 -9 14 -9 h40 q18 1 22 9 q-6 7 -22 7 h-40 q-12 0 -14 -7Z', '#ffffff', 2); path(c, [-6, 2, 14, 2, -8, 26, -18, 26], '#2b83d6'); path(c, [-34, -4, -24, -8, -34, -24, -42, -24], '#e0304a'); for (let i = 0; i < 5; i++) disc(c, -14 + i * 8, -3, 1.9, '#27406f', 0); c.restore(); },
  bulb(c, h) { rays(c, h, '#ffbf2e', '#ffd766'); const y = h / 2 - 4; disc(c, 50, y, 20, '#fffbe0', 2); rect(c, 42, y + 17, 16, 14, '#8d93a8', 2); path(c, [53, y - 13, 41, y + 3, 49, y + 3, 46, y + 14, 59, y - 3, 51, y - 3], '#ff8a1f', 1.6); },
  drop(c, h) { rays(c, h, '#2fa8e6', '#59c0f2'); const y = h / 2; curve(c, `M50 ${y - 30} Q74 ${y + 2} 68 ${y + 14} A19 19 0 0 1 32 ${y + 14} Q26 ${y + 2} 50 ${y - 30}Z`, '#d8f6ff', 2); curve(c, `M40 ${y + 12} q3 9 11 9`, '', 2.4); },
};
function sceneOf(tile: number): Scene {
  const t = BOARD[tile]!;
  if (SCENES[tile]) return SCENES[tile]!;
  switch (t.kind) {
    case 'transport': return tile === 35 ? SCENES.plane! : SCENES[5]!;
    case 'utility': return tile === 12 ? SCENES.bulb! : SCENES.drop!;
    case 'tax': return SCENES[4]!;
    case 'card': return t.deck === 'dana' ? SCENES[2]! : SCENES[7]!;
    default: return SCENES[7]!;
  }
}
export function drawArt(c: Ctx, tile: number, x: number, y: number, w: number, h: number): void {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y);
  // Skala "cover": adegan dirancang untuk rasio 100×62 ke atas.
  const s = Math.max(w / 100, h / 90); const min = Math.max(h / s, 66); const k = Math.max(s, h / min);
  if (h / k < 66) { const q = h / 66; c.fillStyle = '#0000'; const sx = Math.max(q, w / 100); c.translate((w - 100 * sx) / 2, h - 66 * sx); c.scale(sx, sx); sceneOf(tile)(c, 66); } else { c.translate((w - 100 * k) / 2, 0); c.scale(k, k); sceneOf(tile)(c, h / k); }
  c.restore();
}
const artCache = new Map<number, string>();
export function artUrl(tile: number): string {
  let u = artCache.get(tile);
  if (!u) {
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 420;
    drawArt(cv.getContext('2d')!, tile, 0, 0, 640, 420); u = cv.toDataURL('image/webp', 0.9); artCache.set(tile, u);
  }
  return u;
}

/** Gambar petak sudut untuk panel pilih tujuan. */
export function cornerUrl(tile: number): string {
  let u = artCache.get(tile);
  if (!u) { const cv = document.createElement('canvas'); cv.width = cv.height = 420; corner(cv.getContext('2d')!, tile, 420, 420); u = cv.toDataURL('image/webp', 0.9); artCache.set(tile, u); }
  return u;
}

export interface FaceInfo { rent: string | null; ownerColor: string | null }
export const PX = 170;

function text(c: Ctx, s: string, x: number, y: number, size: number, max: number, fill = '#fff', weight = 800, stroke = '#00000066'): void {
  let px = size;
  const set = () => { c.font = `${weight} ${px}px ${FONT}`; };
  set();
  const lines = s.split('\n');
  const widest = Math.max(...lines.map((l) => c.measureText(l).width));
  if (widest > max) { px *= max / widest; set(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  lines.forEach((l, i) => {
    const yy = y + (i - (lines.length - 1) / 2) * px * 0.92;
    if (stroke) { c.lineWidth = px * 0.16; c.strokeStyle = stroke; c.strokeText(l, x, yy); }
    c.fillStyle = fill; c.fillText(l, x, yy);
  });
}
export function stripColor(tile: number): string {
  const t = BOARD[tile]!;
  if (isProperty(t)) return GROUP_COLOR[t.group];
  if (t.kind === 'card') return t.deck === 'dana' ? '#c96a12' : '#1f63b8';
  return '#456a8c';
}
/** Kaki ubin, dibedakan lewat warna saja. Harga jual: kuning pucat bertulisan gelap. Sewa: warna pemilik bertulisan putih. */
function amount(c: Ctx, tile: number, price: string, owner: string | null, x: number, y: number, w: number, h: number, size: number): void {
  const sale = owner === null && isProperty(BOARD[tile]!);
  c.fillStyle = owner ?? (sale ? '#ffe9a3' : '#12304a'); c.fillRect(x, y, w, h);
  text(c, price, x + w / 2, y + h * 0.53, size, w * 0.9, sale ? INK : '#fff', 800, sale ? '' : '#00000088');
}
export function drawFace(cv: HTMLCanvasElement, tile: number, wide: boolean, info: FaceInfo): void {
  const c = cv.getContext('2d')!;
  const { width: w, height: h } = cv;
  const t = BOARD[tile]!;
  c.save(); c.clearRect(0, 0, w, h); c.beginPath(); c.roundRect(0, 0, w, h, 22); c.clip();
  if (tile % 10 === 0) { corner(c, tile, w, h); c.restore(); return; }
  const name = SHORT[tile] ?? t.name;
  const price = isProperty(t) ? info.rent ?? dollar(t.price) : t.kind === 'tax' ? dollar(t.amount) : '';
  const strip = stripColor(tile);
  if (!wide) {
    const top = h * 0.27; const foot = price ? h * 0.2 : 0;
    drawArt(c, tile, 0, top, w, h - top - foot);
    c.fillStyle = strip; c.fillRect(0, 0, w, top); c.fillStyle = '#ffffff2e'; c.fillRect(0, 0, w, top * 0.16); c.fillStyle = INK; c.fillRect(0, top - 4, w, 5);
    text(c, name, w / 2, top * 0.53, name.includes('\n') ? 56 : 66, w * 0.9);
    if (foot) { amount(c, tile, price, info.ownerColor, 0, h - foot, w, foot, 74); c.fillStyle = INK; c.fillRect(0, h - foot - 2, w, 5); }
  } else {
    const top = h * 0.4; const mid = w * 0.47;
    if (price) drawArt(c, tile, 0, top, mid, h - top);
    else { c.fillStyle = tile === 17 || tile === 33 ? '#ffb53f' : '#419be8'; c.fillRect(0, top, w, h - top); drawArt(c, tile, w * 0.27, top, w * 0.46, h - top); }
    c.fillStyle = strip; c.fillRect(0, 0, w, top); c.fillStyle = '#ffffff2e'; c.fillRect(0, 0, w, top * 0.14); c.fillStyle = INK; c.fillRect(0, top - 4, w, 5);
    text(c, name.replace('\n', ' '), w / 2, top * 0.53, 68, w * 0.92);
    if (price) { amount(c, tile, price, info.ownerColor, mid, top, w - mid, h - top, 76); c.fillStyle = INK; c.fillRect(mid, top, 5, h); }
  }
  c.restore();
}
function corner(c: Ctx, tile: number, w: number, h: number): void {
  c.save(); const k = w / 100; c.scale(k, k);
  switch (tile) {
    case 0: rays(c, 100, '#f2a01f', '#ffc247'); path(c, [14, 58, 52, 58, 52, 47, 86, 66, 52, 85, 52, 74, 14, 74], '#e0304a', 2.4); c.restore(); text(c, 'MULAI', w / 2, h * 0.21, 122, w * 0.9, '#fff', 800, INK); text(c, '+$2.000', w * 0.36, h * 0.665, 62, w * 0.4); return;
    case 10: c.fillStyle = '#3d5a78'; c.fillRect(0, 0, 100, 100); rect(c, 26, 5, 69, 62, '#8a5a3c', 2.2); rect(c, 33, 12, 55, 48, '#12304a', 2); for (let i = 0; i < 5; i++) rect(c, 37 + i * 11, 12, 4, 48, '#c9cfe0', 1.2); rect(c, 33, 25, 55, 20, '#e0304a', 2);
      c.fillStyle = '#f5be3b'; c.fillRect(0, 74, 100, 26); c.fillRect(0, 0, 20, 100); c.restore(); text(c, 'PENJARA', w * 0.605, h * 0.355, 74, w * 0.5); text(c, 'Hanya mampir', w / 2, h * 0.875, 66, w * 0.92, INK, 800, ''); return;
    case 20: c.fillStyle = '#2f9a5a'; c.fillRect(0, 0, 100, 100); for (let i = 0; i < 4; i++) rect(c, 8 + i * 27, 44, 2.6, 48, '#ffffff', 0); curve(c, 'M16 78 q0 -12 10 -13 l8 -12 h26 l10 12 q14 1 14 13Z', '#e0304a', 2.2); path(c, [37, 64, 42, 56, 57, 56, 63, 64], '#a5e2ff', 1.5); disc(c, 32, 79, 7, INK, 0); disc(c, 68, 79, 7, INK, 0); c.restore(); text(c, 'Parkir\nBebas', w / 2, h * 0.21, 88, w * 0.9, '#fff', 800, INK); return;
    default: c.fillStyle = '#27408f'; c.fillRect(0, 0, 100, 100); curve(c, 'M14 80 q0 -13 10 -14 l8 -11 h30 l10 11 q14 1 14 14Z', '#ffffff', 2.2); rect(c, 14, 72, 72, 4, '#2b83d6', 0); path(c, [35, 65, 40, 58, 58, 58, 64, 65], '#a5e2ff', 1.5); disc(c, 32, 81, 7, INK, 0); disc(c, 68, 81, 7, INK, 0); rect(c, 42, 48, 8, 7, '#ff4343', 1.4); rect(c, 50, 48, 8, 7, '#4aa3ff', 1.4); c.restore(); text(c, 'Masuk\nPenjara', w / 2, h * 0.22, 88, w * 0.9, '#fff', 800, INK);
  }
}
