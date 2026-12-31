/** Model 3D yang mewakili tiap properti: landmark kota, pelabuhan, bandara, atau perusahaan. */
import { BOARD } from '../engine/board';

/** Kota yang ikonnya sama dengan landmark wilayah di peta. */
const SHARED: Record<number, string> = { 3: 'afrika', 9: 'amsel', 14: 'asean', 24: 'oseania', 34: 'eropa', 39: 'amut' };

export function landmarkId(tile: number): string {
  const t = BOARD[tile]!;
  if (t.kind === 'city') return SHARED[tile] ? `landmark_${SHARED[tile]}` : `kota_${tile}`;
  if (t.kind === 'transport') return tile === 35 ? 'lot_bandara' : 'lot_transport';
  if (t.kind === 'utility') return tile === 12 ? 'lot_listrik' : 'lot_air';
  throw new Error(`Petak ${tile} tidak punya landmark`);
}
