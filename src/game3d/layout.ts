export const TILE_W = 2;
export const CORNER = 2.7;
export const SIDE_D = 1.55;
export const W = CORNER * 2 + TILE_W * 9;
export const D = CORNER * 2 + SIDE_D * 9;
export const TOP = 0.34;

export type Side = 'front' | 'right' | 'back' | 'left' | 'corner';
export interface Rect { x: number; z: number; w: number; d: number; side: Side }

export function tileRect(i: number): Rect {
  const cx = W / 2 - CORNER / 2;
  const cz = D / 2 - CORNER / 2;
  if (i % 10 === 0) {
    const [sx, sz] = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const)[i / 10]!;
    return { x: sx * cx, z: sz * cz, w: CORNER, d: CORNER, side: 'corner' };
  }
  const n = (i % 10) - 0.5;
  if (i < 10) return { x: -W / 2 + CORNER + n * TILE_W, z: cz, w: TILE_W, d: CORNER, side: 'front' };
  if (i < 20) return { x: cx, z: D / 2 - CORNER - n * SIDE_D, w: CORNER, d: SIDE_D, side: 'right' };
  if (i < 30) return { x: W / 2 - CORNER - n * TILE_W, z: -cz, w: TILE_W, d: CORNER, side: 'back' };
  return { x: -cx, z: -D / 2 + CORNER + n * SIDE_D, w: CORNER, d: SIDE_D, side: 'left' };
}
/** Kaveling: baris depan di sisi laut, baris lain di luar papan. */
export function lotRect(i: number): Rect {
  const r = tileRect(i);
  switch (r.side) {
    case 'front': return { ...r, z: r.z - CORNER / 2 - 0.78, d: 1.4 };
    case 'back': return { ...r, z: r.z - CORNER / 2 - 0.82, d: 1.4 };
    case 'right': return { ...r, x: r.x + CORNER / 2 + 1.12, w: 2 };
    case 'left': return { ...r, x: r.x - CORNER / 2 - 1.12, w: 2 };
    default: return r;
  }
}
/** Titik berdiri di petak: `slot` dari `count` bidak yang berbagi petak. */
export function standAt(tile: number, slot = 0, count = 1): { x: number; z: number } {
  const r = tileRect(tile);
  if (count === 1) return { x: r.x + (r.side === 'left' || r.side === 'right' ? 0.35 : 0), z: r.z + (r.side === 'front' ? 0.25 : 0.1) };
  const cols = count <= 4 ? 2 : r.w > 2.2 ? 4 : 3;
  const rows = Math.ceil(count / cols);
  const c = slot % cols;
  const row = Math.floor(slot / cols);
  return {
    x: r.x + ((c + 0.5) / cols - 0.5) * r.w * 0.95 + (row % 2 ? 0.14 : 0),
    z: r.z + (rows === 1 ? 0.1 : ((row + 0.5) / rows - 0.5) * r.d * 0.8),
  };
}
