/** Ilustrasi 22 kota dunia. Setiap adegan digambar di kanvas logis lebar 100, tanah di `h`. */
import { INK, cloud, curve, disc, hill, palm, path, rect, sky, water, type Scene } from './draw';

/** Atap berundak Asia Timur: ujung melengkung ke atas. */
const eave = (c: CanvasRenderingContext2D, x: number, y: number, w: number, k: number, f: string) =>
  curve(c, `M${x - w} ${y - 2} Q${x - w * 0.55} ${y - 2} ${x - w * 0.42} ${y - k} L${x + w * 0.42} ${y - k} Q${x + w * 0.55} ${y - 2} ${x + w} ${y - 2} L${x + w * 0.86} ${y + 2} L${x - w * 0.86} ${y + 2}Z`, f);
const windows = (c: CanvasRenderingContext2D, x: number, y: number, cols: number, rows: number, dx: number, dy: number, f = '#ffe08a') => {
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) rect(c, x + i * dx, y + j * dy, dx * 0.5, dy * 0.5, f, 0);
};

export const CITY_ART: Record<number, Scene> = {
  1(c, h) { // Nairobi: sabana, akasia, jerapah
    sky(c, h, '#ff9d4a', '#ffe7a3'); disc(c, 70, h - 30, 13, '#fff4c2', 0); curve(c, `M-150 ${h} V${h - 22} L4 ${h - 22} Q26 ${h - 44} 34 ${h - 44} H46 Q56 ${h - 42} 82 ${h - 22} H250 V${h}Z`, '#b07a9a'); path(c, [29, h - 40, 34, h - 44, 46, h - 44, 52, h - 40, 46, h - 37, 40, h - 40, 34, h - 36], '#ffffff', 0);
    hill(c, h - 17, h, '#e0a83c', 3); rect(c, 19, h - 36, 3.4, 26, '#7a4a2a', 1.3); disc(c, 20, h - 39, 18, '#4f9a45', 1.6, 6); disc(c, 27, h - 45, 11, '#6bb552', 1.4, 4.5);
    curve(c, `M57 ${h - 7} V${h - 26} Q58 ${h - 31} 66 ${h - 31} L71 ${h - 56} L76 ${h - 55} L77 ${h - 27} L76 ${h - 7} H73 L72 ${h - 20} H62 L61 ${h - 7}Z`, '#f7c04a'); curve(c, `M70 ${h - 56} L73 ${h - 62} L84 ${h - 58} L83 ${h - 54} L75 ${h - 53}Z`, '#f7c04a'); disc(c, 76.500, h - 58.500, 1, INK, 0);
    for (const [x, y, r] of [[64, 26, 2.4], [70, 24, 2.2], [73, 33, 1.8], [73.5, 41, 1.7], [74, 48, 1.5]] as const) disc(c, x, h - y, r, '#a8602a', 0);
  },
  3(c, h) { // Kairo: piramida
    sky(c, h, '#4db7e6', '#ffe6ae'); disc(c, 82, 16, 8, '#fff3b0', 0); const b = h - 14;
    for (const [x, w, k, a, d] of [[76, 24, 26, '#f0bd62', '#cf9440'], [40, 38, 45, '#ffd27a', '#dfa24a']] as const) { path(c, [x - w, b, x, b - k, x + w, b], a); path(c, [x, b - k, x + w, b, x + w * 0.2, b], d, 1.2); path(c, [x - w * 0.16, b - k * 0.84, x, b - k, x + w * 0.16, b - k * 0.84, x + w * 0.03, b - k * 0.78], '#fff3cf', 1.1); }
    hill(c, h - 13, h, '#f2cf83', 3); palm(c, 6, h - 6, 1.15);
    curve(c, `M62 ${h - 3} v-9 q0 -6 5 -7 q3 -8 8 0 q5 -1 6 4 l5 -8 l4 1 l-1 4 l-3 1 q-2 9 -7 9 v5 h-3 v-6 h-9 v6Z`, '#b8763a', 1.5);
  },
  6(c, h) { // Lima: Machu Picchu dan llama
    sky(c, h, '#52b6e8', '#dff6e2'); cloud(c, 20, 18, 0.9); curve(c, `M-150 ${h} V${h - 28} Q10 ${h - 34} 28 ${h - 38} Q42 ${h - 64} 50 ${h - 64} Q58 ${h - 60} 66 ${h - 34} Q90 ${h - 30} 250 ${h - 34} V${h}Z`, '#3f8f5a'); cloud(c, 72, h - 40, 0.8);
    for (let i = 0; i < 4; i++) path(c, [-20 + i * 4, h - 26 + i * 7, 66 - i * 3, h - 26 + i * 7, 72 - i * 3, h - 19 + i * 7, -20 + i * 4, h - 19 + i * 7], i % 2 ? '#8ccf5c' : '#6cba4e', 1.3);
    rect(c, 10, h - 34, 13, 9, '#d8c7a4', 1.3); path(c, [8, h - 34, 16.5, h - 42, 25, h - 34], '#b98d4e', 1.3); rect(c, 30, h - 33, 10, 8, '#d8c7a4', 1.3); path(c, [28.500, h - 33, 35, h - 40, 41.500, h - 33], '#b98d4e', 1.3);
    curve(c, `M62 ${h - 4} v-14 q0 -7 8 -7 h9 l1 -17 l3 -5 l2 4 h5 q4 1 3 5 l-5 1 l-1 20 q0 4 -3 5 v8 h-4 v-7 h-10 v7Z`, '#fff4e2', 1.7); disc(c, 86.500, h - 40, 1.1, INK, 0); rect(c, 66, h - 25, 11, 6, '#e23a4b', 1.2); rect(c, 66, h - 22.500, 11, 1.6, '#ffc93a', 0);
  },
  8(c, h) { // Buenos Aires: Obelisco dan rumah warna-warni La Boca
    sky(c, h, '#6cc6f2', '#fff0c4'); cloud(c, 80, 15, 0.9); path(c, [45, h - 8, 47, h - 60, 50, h - 67, 53, h - 60, 55, h - 8], '#ffffff', 1.8); path(c, [50, h - 67, 53, h - 60, 55, h - 8, 51, h - 8], '#cfd8e6', 0);
    for (const [x, w, k, f, r] of [[4, 18, 30, '#ffd23f', '#e23a4b'], [22, 17, 24, '#2f9de0', '#ffd23f'], [62, 17, 27, '#ff6f4e', '#2b9c8c'], [79, 18, 33, '#3fb871', '#ffd23f']] as const) { rect(c, x, h - 8 - k, w, k, f); rect(c, x - 1, h - 10 - k, w + 2, 3.4, r, 1.2); rect(c, x + 3, h - 3 - k, 4, 6, '#fff6de', 1.1); rect(c, x + w - 7, h - 3 - k, 4, 6, '#fff6de', 1.1); rect(c, x + w / 2 - 2.6, h - 17, 5.2, 9, '#5a3320', 1.1); }
    rect(c, -150, h - 8, 400, 10, '#8b93a8', 1.5); for (let i = -10; i < 25; i++) rect(c, i * 11, h - 4.500, 6, 1.4, '#ffffff', 0);
  },
  9(c, h) { // Rio de Janeiro: Gunung Gula dan patung di puncak bukit
    sky(c, h, '#ff8f6b', '#ffe59e'); disc(c, 24, h - 32, 11, '#fff5c4', 0); water(c, h - 22, h, '#1c9fc4');
    curve(c, `M-150 ${h - 14} V${h - 24} H2 Q8 ${h - 47} 18 ${h - 47} Q30 ${h - 45} 34 ${h - 20} Z`, '#4a8f62'); curve(c, `M38 ${h - 15} Q52 ${h - 26} 60 ${h - 42} Q68 ${h - 47} 76 ${h - 41} Q88 ${h - 24} 250 ${h - 20} V${h - 12}Z`, '#2f8a55');
    path(c, [65, h - 43, 66.500, h - 58, 54, h - 58, 54, h - 61.500, 66, h - 62.500, 70, h - 62.500, 82, h - 61.500, 82, h - 58, 69.500, h - 58, 71, h - 43], '#f6f1e6', 1.4); disc(c, 68, h - 65.500, 2.9, '#f6f1e6', 1.3);
    curve(c, `M-150 ${h + 2} V${h - 9} Q50 ${h - 1} 250 ${h - 12} V${h + 2}Z`, '#ffe3a0'); palm(c, 85, h - 6, 0.95); path(c, [20, h - 4, 29, h - 14, 38, h - 4], '#e23a4b', 1.4); path(c, [26, h - 4, 29, h - 14, 32, h - 4], '#fff', 0);
  },
  11(c, h) { // Bangkok: candi berlapis emas
    sky(c, h, '#ffb347', '#fff0b8'); disc(c, 50, h - 34, 22, '#fff8d6', 0); const b = h - 12;
    for (const [x, k, w] of [[18, 34, 8], [82, 34, 8], [50, 56, 13]] as const) { curve(c, `M${x - w} ${b} L${x - w * 0.8} ${b - k * 0.3} Q${x - w * 0.35} ${b - k * 0.5} ${x - w * 0.18} ${b - k * 0.85} L${x} ${b - k} L${x + w * 0.18} ${b - k * 0.85} Q${x + w * 0.35} ${b - k * 0.5} ${x + w * 0.8} ${b - k * 0.3} L${x + w} ${b}Z`, '#f5b52e'); for (const t of [0.12, 0.28, 0.46]) rect(c, x - w * (0.98 - t), b - k * t, w * 2 * (0.98 - t), 2.2, '#e2583d', 0.9); }
    for (const x of [33, 67]) { rect(c, x - 7, b - 13, 14, 13, '#fff7e4', 1.3); eave(c, x, b - 13, 11, 9, '#e2583d'); eave(c, x, b - 19, 7, 8, '#2b9c6c'); rect(c, x - 2, b - 8, 4, 8, '#7a3a20', 1); } water(c, h - 11, h, '#2796b8');
  },
  13(c, h) { // Kuala Lumpur: menara kembar
    sky(c, h, '#5a6fd8', '#ffc7a6'); disc(c, 50, h - 38, 14, '#fff1c4', 0); for (const [x, k] of [[2, 20], [13, 27], [76, 24], [88, 31]] as const) { rect(c, x, h - 10 - k, 11, k, '#8c86c9', 1.3); windows(c, x + 2, h - 8 - k, 2, 4, 4.4, 5); }
    for (const x of [35, 65]) { rect(c, x - 8, h - 38, 16, 29, '#dfe9f5'); rect(c, x - 6.500, h - 50, 13, 13, '#cfdded'); rect(c, x - 4.500, h - 57, 9, 8, '#dfe9f5', 1.3); path(c, [x - 3, h - 57, x, h - 67, x + 3, h - 57], '#aebfd6', 1.3); for (let i = 0; i < 6; i++) rect(c, x - 7, h - 35 + i * 4.4, 14, 1.3, '#7fa0c4', 0); }
    rect(c, 43, h - 34, 14, 3.4, '#f2b632', 1.3); path(c, [47, h - 31, 50, h - 24, 53, h - 31], '#00000000', 1.3); hill(c, h - 10, h, '#3f9f5c', 3);
  },
  14(c, h) { // Jakarta: Monas
    sky(c, h, '#39aee8', '#d6f5ee'); cloud(c, 18, 15, 1); cloud(c, 84, 22, 0.8); for (const [x, k, f] of [[1, 24, '#7fb4dd'], [14, 33, '#6a9fd0'], [73, 36, '#6a9fd0'], [86, 27, '#7fb4dd']] as const) { rect(c, x, h - 12 - k, 12, k, f, 1.3); windows(c, x + 2, h - 9 - k, 2, 5, 5, 5, '#e6f6ff'); }
    hill(c, h - 13, h, '#5fbf62', 3); path(c, [47.500, h - 14, 48.500, h - 55, 51.500, h - 55, 52.500, h - 14], '#ffffff', 1.6); path(c, [32, h - 21, 68, h - 21, 58, h - 13, 42, h - 13], '#f4f0e4'); rect(c, 44, h - 58, 12, 4, '#f4f0e4', 1.3); curve(c, `M45 ${h - 58} Q43 ${h - 66} 51 ${h - 72} Q57 ${h - 65} 55 ${h - 58}Z`, '#ffb71f', 1.5); rect(c, 38, h - 12, 24, 5, '#d9d2c0', 1.3); path(c, [44, h, 47, h - 7, 53, h - 7, 56, h], '#f2dfb0', 1);
  },
  16(c, h) { // Istanbul: kubah di tepi Bosporus
    sky(c, h, '#ff8e7a', '#ffe3b0'); disc(c, 80, 18, 7, '#fff5c8', 0); const b = h - 15; for (const x of [9, 24, 73, 88]) { rect(c, x - 1.8, b - 40, 3.6, 40, '#f5ead9', 1.3); path(c, [x - 2.6, b - 40, x, b - 50, x + 2.6, b - 40], '#46648f', 1.2); rect(c, x - 3, b - 28, 6, 2, '#d9c8ac', 1); }
    rect(c, 18, b - 16, 62, 16, '#f0dfc6'); for (const [x, y, r] of [[30, 16, 9], [68, 16, 9], [49, 22, 16]] as const) { curve(c, `M${x - r} ${b - y} Q${x - r} ${b - y - r * 1.05} ${x} ${b - y - r * 1.05} Q${x + r} ${b - y - r * 1.05} ${x + r} ${b - y}Z`, '#5f86b8'); rect(c, x - 0.7, b - y - r * 1.05 - 5, 1.4, 5, '#f5b52e', 0.6); }
    rect(c, 33, b - 23, 32, 23, '#e6d2b4', 1.5); for (const x of [23, 38, 49, 60, 75]) curve(c, `M${x - 2.6} ${b} v-8 q2.6 -5 5.2 0 v8Z`, '#7a4a34', 1.1); water(c, h - 14, h, '#2a86b5'); curve(c, `M40 ${h - 6} q12 6 24 0 l-3 5 h-18Z`, '#e23a4b', 1.3); path(c, [51, h - 7, 51, h - 17, 60, h - 8], '#ffffff', 1.2);
  },
  18(c, h) { // Delhi: kuil teratai
    sky(c, h, '#ff9f5c', '#ffeec2'); disc(c, 50, h - 34, 25, '#fff6d0', 0); const b = h - 14; const petal = (x: number, w: number, k: number, lean: number, f: string) => curve(c, `M${x - w} ${b} Q${x - w * 1.1 + lean * 0.4} ${b - k * 0.7} ${x + lean} ${b - k} Q${x + w * 1.1 + lean * 0.4} ${b - k * 0.7} ${x + w} ${b}Z`, f);
    petal(36, 13, 40, -4, '#dfe6f2'); petal(64, 13, 40, 4, '#dfe6f2'); petal(50, 14, 50, 0, '#ffffff'); petal(22, 13, 29, -9, '#eef2fa'); petal(78, 13, 29, 9, '#eef2fa'); petal(38, 12, 30, -3, '#ffffff'); petal(62, 12, 30, 3, '#ffffff'); petal(50, 10, 23, 0, '#e8edf7');
    rect(c, 8, b, 84, 4, '#e2c79a', 1.3); water(c, h - 10, h, '#3aa9d8'); hill(c, h - 3, h, '#5fb04f', 1);
  },
  19(c, h) { // Dubai: hotel layar di teluk
    sky(c, h, '#2fb1de', '#ffeec4'); disc(c, 18, 17, 8, '#fff6c0', 0); for (const [x, k] of [[2, 22], [12, 30], [22, 18]] as const) rect(c, x, h - 18 - k, 9, k, '#b8c9dc', 1.2); path(c, [30, h - 18, 35, h - 66, 40, h - 18], '#a9bfd6', 1.4); water(c, h - 20, h, '#18a6b9');
    curve(c, `M56 ${h - 15} V${h - 65} Q86 ${h - 50} 84 ${h - 15}Z`, '#ffffff', 2); for (let i = 0; i < 7; i++) { const y = h - 20 - i * 5.6; c.strokeStyle = '#43b4dc'; c.lineWidth = 2; c.beginPath(); c.moveTo(59, y); c.lineTo(82 - i * i * 0.42, y); c.stroke(); } rect(c, 54, h - 71, 3, 57, '#e8eef6', 1.3); disc(c, 63, h - 61, 5, '#f5b52e', 1.3, 1.8);
    curve(c, `M44 ${h - 9} Q70 ${h - 20} 250 ${h - 14} V${h + 2} H40Z`, '#f7dc95'); palm(c, 88, h - 9, 1);
  },
  21(c, h) { // Auckland: menara dan perahu layar
    sky(c, h, '#58bdf0', '#e4f8ea'); cloud(c, 80, 16, 1); for (const [x, k, f] of [[8, 22, '#8fb8d8'], [20, 30, '#73a3cc'], [62, 27, '#8fb8d8'], [74, 20, '#73a3cc']] as const) { rect(c, x, h - 20 - k, 11, k, f, 1.3); windows(c, x + 2, h - 17 - k, 2, 4, 4.4, 5, '#eefaff'); }
    path(c, [42, h - 20, 44, h - 50, 48, h - 50, 50, h - 20], '#e9eef5', 1.5); path(c, [37, h - 56, 55, h - 56, 51, h - 48, 41, h - 48], '#3f78b0', 1.5); rect(c, 39, h - 59, 14, 3, '#e9eef5', 1.2); path(c, [44.500, h - 59, 46, h - 74, 47.500, h - 59], '#e23a4b', 1.2); hill(c, h - 21, h, '#5cb85f', 3); water(c, h - 17, h, '#1e8fc0');
    for (const [x, y, s, f] of [[26, h - 8, 1, '#ffffff'], [72, h - 6, 1.25, '#ffd23f']] as const) { path(c, [x, y, x, y - 17 * s, x + 11 * s, y - 2], f, 1.4); path(c, [x - 1.500, y - 2, x - 1.500, y - 13 * s, x - 8 * s, y - 2], '#e23a4b', 1.3); path(c, [x - 9 * s, y, x + 11 * s, y, x + 7 * s, y + 4, x - 6 * s, y + 4], '#24406e', 1.3); }
  },
  23(c, h) { // Melbourne: trem dan stasiun tua
    sky(c, h, '#7cc7ee', '#fff1c9'); cloud(c, 16, 14, 0.9); const b = h - 12; rect(c, 6, b - 26, 88, 26, '#f3c36b'); curve(c, `M36 ${b - 26} Q36 ${b - 48} 50 ${b - 48} Q64 ${b - 48} 64 ${b - 26}Z`, '#3f9b86'); rect(c, 47.500, b - 56, 5, 9, '#f3c36b', 1.3); for (const x of [6, 82]) { rect(c, x, b - 36, 12, 36, '#e0a94c'); path(c, [x - 1, b - 36, x + 6, b - 46, x + 13, b - 36], '#3f9b86', 1.4); }
    for (let i = 0; i < 6; i++) curve(c, `M${21 + i * 10} ${b - 12} v-7 q3 -5 6 0 v7Z`, '#7a4a34', 1); rect(c, -150, h - 13, 400, 15, '#8b93a8', 1.3); rect(c, 22, h - 25, 56, 18, '#2f9a5a', 1.8); rect(c, 22, h - 28, 56, 4, '#ffd23f', 1.4); for (let i = 0; i < 5; i++) rect(c, 26 + i * 10.4, h - 22, 7.400, 7, '#dff5ff', 1.2); rect(c, 22, h - 12, 56, 2, '#ffd23f', 0); for (const x of [33, 67]) disc(c, x, h - 6, 3.4, INK, 0); path(c, [48, h - 28, 56, h - 36, 57, h - 35, 50, h - 28], INK, 0);
  },
  24(c, h) { // Sydney: gedung opera dan jembatan pelabuhan
    sky(c, h, '#38aeea', '#e6f8f4'); cloud(c, 24, 14, 0.9); water(c, h - 19, h, '#1b80bd'); c.lineWidth = 3; c.strokeStyle = '#5b6c85'; c.beginPath(); c.moveTo(-10, h - 20); c.quadraticCurveTo(26, h - 66, 64, h - 20); c.stroke(); c.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const x = -4 + i * 7.6; const t = (x + 10) / 74; c.beginPath(); c.moveTo(x, h - 24); c.lineTo(x, h - 20 - 92 * t * (1 - t)); c.stroke(); } rect(c, -150, h - 26, 214, 3, '#5b6c85', 1);
    const b = h - 17; for (const [x, w, k] of [[42, 17, 23], [55, 19, 34], [70, 17, 26]] as const) { curve(c, `M${x} ${b} Q${x - 2} ${b - k * 0.8} ${x + w * 0.95} ${b - k} Q${x + w * 1.25} ${b - k * 0.45} ${x + w * 1.15} ${b}Z`, '#ffffff', 1.8); curve(c, `M${x + w * 0.5} ${b} Q${x + w * 0.5} ${b - k * 0.6} ${x + w * 0.95} ${b - k}`, '', 1); } path(c, [34, b, 96, b, 92, b + 6, 38, b + 6], '#d59a68', 1.6);
    path(c, [16, h - 6, 16, h - 18, 25, h - 7], '#ffd23f', 1.3); path(c, [9, h - 6, 27, h - 6, 24, h - 2, 12, h - 2], '#e23a4b', 1.3);
  },
  26(c, h) { // Beijing: kuil langit
    sky(c, h, '#ff9a5a', '#ffecb8'); disc(c, 80, 17, 8, '#fff6c8', 0); const b = h - 13; for (const [w, y] of [[42, 0], [35, 4], [28, 8]] as const) rect(c, 50 - w, b - y, w * 2, 4.4, '#fffaf0', 1.3);
    for (const [w, y, k] of [[22, 12, 12], [17, 28, 9], [12, 41, 7]] as const) { rect(c, 50 - w * 0.78, b - y - k + 4, w * 1.56, k, '#d8392f', 1.4); for (let i = 0; i < 5; i++) rect(c, 50 - w * 0.62 + i * w * 0.28, b - y - k + 5, 1.6, k - 2, '#ffc93a', 0); eave(c, 50, b - y - k + 3, w * 1.22, 7, '#2a62b8'); } disc(c, 50, b - 54, 3.2, '#ffc93a', 1.3); hill(c, h - 8, h, '#6cb95a', 2);
  },
  27(c, h) { // Seoul: istana dan menara di bukit
    sky(c, h, '#7fb8f2', '#ffe6d6'); cloud(c, 22, 17, 0.8); hill(c, h - 34, h, '#5aa877', 12); rect(c, 78.500, h - 60, 3, 24, '#e8edf4', 1.3); rect(c, 74, h - 55, 12, 6, '#2f5f9e', 1.4); path(c, [79, h - 60, 80, h - 72, 81, h - 60], '#e23a4b', 1.1);
    const b = h - 10; rect(c, 8, b - 12, 62, 12, '#d9cdb8'); for (const x of [18, 36, 54]) curve(c, `M${x - 1} ${b} v-6 q4 -6 8 0 v6Z`, '#4a3a3a', 1.2); rect(c, 14, b - 21, 50, 9, '#c9463a', 1.4); for (let i = 0; i < 7; i++) rect(c, 17 + i * 7, b - 21, 1.8, 9, '#2b8f74', 0); eave(c, 39, b - 22, 36, 9, '#36506b'); rect(c, 23, b - 35, 32, 6, '#c9463a', 1.3); eave(c, 39, b - 36, 27, 9, '#36506b'); hill(c, h - 6, h, '#8fce6e', 1);
    for (const [x, y] of [[88, 14], [94, 18], [84, 19]] as const) disc(c, x, h - y, 5, '#ffa9c4', 1.1);
  },
  29(c, h) { // Tokyo: Fuji, gerbang torii, sakura
    sky(c, h, '#f98fa4', '#ffeccf'); disc(c, 26, 20, 9, '#ff5b57', 0); curve(c, `M-150 ${h} V${h - 18} H8 Q40 ${h - 30} 50 ${h - 58} H64 Q74 ${h - 30} 108 ${h - 18} H250 V${h}Z`, '#5577b5'); path(c, [44.500, h - 45, 50, h - 58, 64, h - 58, 69.500, h - 45, 64, h - 49, 60, h - 43, 56, h - 49, 51, h - 43], '#ffffff', 1.2); water(c, h - 18, h, '#3a90c4');
    const b = h - 5; for (const x of [25, 52]) rect(c, x, b - 34, 5, 34, '#e23d2f', 1.6); rect(c, 20, b - 27, 42, 4, '#e23d2f', 1.5); curve(c, `M14 ${b - 40} Q41 ${b - 35} 68 ${b - 40} L66 ${b - 33} Q41 ${b - 30} 16 ${b - 33}Z`, '#c22a22', 1.7); rect(c, 38.500, b - 33, 5, 7, '#ffd23f', 1.2);
    curve(c, `M100 ${h} Q90 ${h - 20} 84 ${h - 30}`, '', 3); for (const [x, y, r] of [[84, 34, 8], [95, 40, 10], [92, 28, 7]] as const) disc(c, x, h - y, r, '#ffb3cb', 1.2);
  },
  31(c, h) { // Roma: Kolosseum
    sky(c, h, '#ffab5e', '#fff0c0'); disc(c, 16, 18, 8, '#fff8d0', 0); const b = h - 11; for (const x of [4, 92]) { rect(c, x, b - 10, 3, 10, '#6b4a2e', 1); curve(c, `M${x - 4} ${b - 8} Q${x + 1.5} ${b - 54} ${x + 7} ${b - 8}Z`, '#3c8a56', 1.3); }
    curve(c, `M14 ${b} V${b - 40} Q34 ${b - 46} 52 ${b - 44} L56 ${b - 34} L64 ${b - 33} L68 ${b - 24} Q80 ${b - 23} 86 ${b - 20} V${b}Z`, '#e6b878', 2); for (const [y, n] of [[2, 8], [15, 8], [28, 5]] as const) for (let i = 0; i < n; i++) curve(c, `M${18 + i * 8.4} ${b - y} v-6 q2.700 -5 5.400 0 v6Z`, '#8a4f34', 1); for (const [y, x] of [[13.500, 86], [26.500, 56]] as const) rect(c, 14, b - y - 0.500, x - 14, 1.8, '#fff0cc', 0.7); hill(c, h - 10, h, '#a6b95a', 2);
  },
  32(c, h) { // London: menara jam dan bus tingkat
    sky(c, h, '#8fb4dc', '#ffe9cc'); cloud(c, 70, 17, 1.1, '#ffffff'); cloud(c, 90, 26, 0.7, '#ffffff'); rect(c, 34, h - 30, 70, 20, '#d9a85c'); for (let i = 0; i < 6; i++) { rect(c, 39 + i * 10.500, h - 25, 4, 9, '#7a5030', 1); path(c, [38.500 + i * 10.500, h - 30, 41 + i * 10.500, h - 37, 43.500 + i * 10.500, h - 30], '#c08f45', 1); }
    rect(c, 17, h - 54, 16, 45, '#e6b768', 1.8); rect(c, 15, h - 57, 20, 18, '#f0c983', 1.7); disc(c, 25, h - 48, 6.6, '#fffdf2', 1.6); c.lineWidth = 1.6; c.beginPath(); c.moveTo(25, h - 52.500); c.lineTo(25, h - 48); c.lineTo(28.500, h - 46); c.stroke(); path(c, [16, h - 57, 25, h - 75, 34, h - 57], '#3e6a72', 1.6); for (let i = 0; i < 3; i++) rect(c, 20 + i * 4, h - 36, 1.8, 25, '#a97836', 0);
    rect(c, -150, h - 10, 400, 12, '#7d879d', 1.3); rect(c, 52, h - 30, 38, 24, '#e02f35', 2); for (const y of [27, 17]) for (let i = 0; i < 4; i++) rect(c, 55 + i * 8.400, h - y, 6.200, 5.600, '#d9f2ff', 1.1); rect(c, 52, h - 20.500, 38, 2, '#ffe3a0', 0); for (const x of [61, 81]) disc(c, x, h - 5, 4, INK, 0);
  },
  34(c, h) { // Paris: Menara Eiffel
    sky(c, h, '#8f7be0', '#ffcfb8'); disc(c, 76, 20, 9, '#fff3cc', 0); cloud(c, 20, 20, 0.8); for (const [x, k] of [[-6, 17], [10, 14], [70, 15], [86, 18]] as const) { rect(c, x, h - 12 - k, 16, k, '#fbe6cb', 1.3); path(c, [x - 1, h - 12 - k, x + 2, h - 18 - k, x + 14, h - 18 - k, x + 17, h - 12 - k], '#5f6f9c', 1.3); windows(c, x + 2.500, h - 9 - k, 3, 2, 4.600, 6, '#8a6a5a'); }
    const b = h - 9; curve(c, `M27 ${b} Q43 ${b - 20} 47 ${b - 60} H53 Q57 ${b - 20} 73 ${b} H62 Q50 ${b - 20} 38 ${b}Z`, '#a9643f', 2); path(c, [45, b - 28, 55, b - 28, 53, b - 40, 47, b - 40], '#ffd9b8', 1); for (const [w, y] of [[15, 19], [9, 32], [5, 60]] as const) rect(c, 50 - w, b - y, w * 2, 3.200, '#8a4a30', 1.3); path(c, [49, b - 60, 50, b - 72, 51, b - 60], '#8a4a30', 1.1); hill(c, h - 9, h, '#5eae5a', 2); for (const x of [16, 84]) disc(c, x, h - 9, 6, '#3c9050', 1.2);
  },
  37(c, h) { // Los Angeles: matahari terbenam, palem, mobil atap terbuka
    sky(c, h, '#7a4fd0', '#ff9f6e'); disc(c, 52, h - 27, 19, '#ffe27a', 0); for (let i = 0; i < 3; i++) { c.fillStyle = '#ff9f6e'; c.fillRect(30, h - 26 + i * 5, 44, 1.4 + i * 0.6); } hill(c, h - 21, h, '#b0487e', 6); rect(c, -150, h - 13, 400, 15, '#4a4468', 1.3); for (let i = -10; i < 24; i++) rect(c, i * 12, h - 3.500, 7, 1.4, '#ffe08a', 0);
    palm(c, 8, h - 12, 1.9); palm(c, 78, h - 12, 1.5); curve(c, `M28 ${h - 8} q0 -8 9 -9 h9 l5 -7 h2 l-2 7 h14 q13 1 13 9 Z`, '#ff4f6d', 1.9); rect(c, 28, h - 11.500, 50, 2, '#ffffff', 0); for (const x of [38, 67]) { disc(c, x, h - 7, 5, INK, 0); disc(c, x, h - 7, 2.2, '#dfe6f0', 0); }
  },
  39(c, h) { // New York: Patung Liberty dan pencakar langit
    sky(c, h, '#3f9fe6', '#ffe9c0'); for (const [x, k, f] of [[-4, 30, '#6d86b8'], [8, 40, '#869fce'], [20, 26, '#6d86b8'], [72, 34, '#869fce'], [84, 45, '#6d86b8'], [95, 28, '#869fce']] as const) { rect(c, x, h - 14 - k, 12, k, f, 1.3); windows(c, x + 2, h - 11 - k, 2, Math.floor(k / 6), 5, 5.500); } path(c, [89, h - 59, 90, h - 72, 91, h - 59], '#6d86b8', 1.1); water(c, h - 14, h, '#1f7fb2');
    path(c, [36, h - 8, 39, h - 24, 61, h - 24, 64, h - 8], '#dcb98a', 1.7); rect(c, 37, h - 27, 26, 4, '#f0d6ac', 1.3); const g = '#5cc0a4'; curve(c, `M41 ${h - 27} Q44 ${h - 42} 45 ${h - 52} H55 Q57 ${h - 40} 59 ${h - 27}Z`, g, 1.8); curve(c, `M54 ${h - 51} L62 ${h - 66} L65 ${h - 64} L58 ${h - 46}Z`, g, 1.5); curve(c, `M47 ${h - 27} Q50 ${h - 40} 48 ${h - 50}`, '', 1); path(c, [60, h - 66, 67, h - 66, 65, h - 63, 62, h - 63], '#ffc93a', 1.1); curve(c, `M61 ${h - 66} q-1 -5 3 -9 q4 5 2 9Z`, '#ff9a2e', 1.1);
    rect(c, 38, h - 45, 8, 10, g, 1.4); disc(c, 50, h - 56, 4.6, g, 1.5); for (let i = -2; i <= 2; i++) path(c, [50 + i * 1.7 - 0.900, h - 60, 50 + i * 4, h - 67 + Math.abs(i) * 1.5, 50 + i * 1.7 + 0.900, h - 60], g, 0.9);
  },
};
