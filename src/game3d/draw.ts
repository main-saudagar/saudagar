/** Kuas dasar ilustrasi: bentuk datar bergaris tepi di kanvas logis lebar 100. */
export type Ctx = CanvasRenderingContext2D;
export const INK = '#12243a';

export function path(c: Ctx, pts: number[], fill: string, line = 1.6, close = true): void {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i]!, pts[i + 1]!);
  if (close) c.closePath();
  c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
}
export const rect = (c: Ctx, x: number, y: number, w: number, h: number, f: string, l = 1.6) => path(c, [x, y, x + w, y, x + w, y + h, x, y + h], f, l);
export function disc(c: Ctx, x: number, y: number, r: number, f: string, l = 1.6, ry = r): void {
  c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); c.fillStyle = f; c.fill();
  if (l) { c.lineWidth = l; c.strokeStyle = INK; c.stroke(); }
}
export function curve(c: Ctx, d: string, f: string, l = 1.6): void {
  const p = new Path2D(d);
  if (f) { c.fillStyle = f; c.fill(p); }
  if (l) { c.lineWidth = l; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round'; c.stroke(p); }
}
export function sky(c: Ctx, h: number, top: string, bottom: string): void {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom);
  c.fillStyle = g; c.fillRect(-150, 0, 400, h);
}
export function rays(c: Ctx, h: number, a: string, b: string): void {
  c.fillStyle = a; c.fillRect(-150, 0, 400, h); c.fillStyle = b;
  for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; c.beginPath(); c.moveTo(50, h / 2); c.lineTo(50 + Math.cos(t) * 300, h / 2 + Math.sin(t) * 300); c.lineTo(50 + Math.cos(t + 0.26) * 300, h / 2 + Math.sin(t + 0.26) * 300); c.fill(); }
}
export const cloud = (c: Ctx, x: number, y: number, s: number, f = '#ffffffcc') => { for (const [dx, dy, r] of [[-6, 1, 4], [0, -1, 6], [7, 1, 4.5]] as const) disc(c, x + dx * s, y + dy * s, r * s, f, 0); };
export const palm = (c: Ctx, x: number, y: number, s: number) => {
  curve(c, `M${x} ${y} Q${x + 1 * s} ${y - 12 * s} ${x + 5 * s} ${y - 22 * s} L${x + 7 * s} ${y - 21 * s} Q${x + 3.5 * s} ${y - 11 * s} ${x + 3 * s} ${y}Z`, '#8a5a30', 1.1);
  for (const [dx, dy] of [[-12, -1], [-8, -8], [3, -10], [12, -6], [13, 2]] as const) curve(c, `M${x + 6 * s} ${y - 22 * s} q${dx * 0.4 * s} ${(dy - 5) * s} ${dx * s} ${(dy + 3) * s} q${-dx * 0.4 * s} ${-3 * s} ${-dx * s} ${-(dy + 3) * s}`, '#2f9a4a', 1);
};
export const water = (c: Ctx, y: number, h: number, f = '#2492c9') => {
  c.fillStyle = f; c.fillRect(-150, y, 400, h - y); c.strokeStyle = '#ffffff88'; c.lineWidth = 1.4; c.lineCap = 'round';
  for (let i = -14; i < 21; i++) { const x = i < 0 ? i * 9 : i < 7 ? (i * 31) % 92 : 40 + i * 9; const yy = y + 4 + ((Math.abs(i) * 5) % Math.max(4, h - y - 5)); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + 9, yy); c.stroke(); }
};
export const hill = (c: Ctx, y: number, h: number, f: string, k = 8) => curve(c, `M-150 ${h + 2} L-150 ${y + 2} Q-60 ${y - k} -2 ${y + k} Q25 ${y - k} 52 ${y + 3} T102 ${y} Q160 ${y - k} 250 ${y + 4} L250 ${h + 2}Z`, f, 1.4);

export type Scene = (c: Ctx, h: number) => void;
