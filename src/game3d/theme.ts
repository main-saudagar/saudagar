import type { GroupId } from '../engine/types';

export const GROUP_COLOR: Record<GroupId, string> = {
  afrika: '#c9791a', amsel: '#2f9e44', asean: '#0f9c8f', asiabarat: '#8a4bd6',
  oseania: '#1f86d6', astim: '#dc3a72', eropa: '#2a4bb0', amut: '#d9362f',
  transport: '#3d6a84', utility: '#7d6a2a',
};
export const CHARS = [
  { id: 'char_ratna', name: 'Ratna', role: 'Juragan kopi', color: '#e8a91c' },
  { id: 'char_togar', name: 'Togar', role: 'Kapten kapal', color: '#2f6be0' },
  { id: 'char_sekar', name: 'Sekar', role: 'Arsitek', color: '#f07a22' },
  { id: 'char_wayan', name: 'Wayan', role: 'Pemahat', color: '#2f9e4a' },
  { id: 'char_mince', name: 'Mince', role: 'Penyelam', color: '#14a89b' },
  { id: 'char_ujang', name: 'Ujang', role: 'Pembalap', color: '#dd2f48' },
  { id: 'char_lela', name: 'Nyai Lela', role: 'Pedagang batik', color: '#d6358f' },
  { id: 'char_bimo', name: 'Bimo', role: 'Astronom', color: '#7446dc' },
] as const;
/** Nama pendek di ubin: maksimal dua baris. */
export const SHORT: Record<number, string> = {
  2: 'Dana\nUmum', 17: 'Dana\nUmum', 33: 'Dana\nUmum', 4: 'Pajak\nHasil', 38: 'Pajak\nMewah', 12: 'Listrik', 28: 'Air',
  5: 'Pel.\nSingapura', 15: 'Pel. Rotterdam', 25: 'Pel.\nShanghai', 35: 'Heathrow', 8: 'Buenos\nAires', 9: 'Rio de\nJaneiro',
};
