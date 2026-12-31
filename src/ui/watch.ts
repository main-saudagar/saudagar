/** Kalimat status untuk penonton TV. Murni, tanpa DOM. */
import { prop } from '../engine/board';
import { dollar } from '../engine/format';
import type { GameState } from '../engine/types';

export interface Watch { title: string; text: string; tile: number | null; mood: 'open' | 'sad' | 'happy' }
/** Apa yang sedang ditunggu dari seorang pemain, dalam kalimat yang jelas bagi penonton. */
export function watchText(s: GameState, p: number, away: boolean): Watch {
  const x = s.players[p]!; const turn = `Giliran ${x.name}`; const ph = s.phase;
  const w = (title: string, text: string, tile: number | null = null, mood: Watch['mood'] = 'open'): Watch => ({ title, text: away ? `HP ${x.name} terputus. Buka lagi halamannya, atau pilih komputer dari HP lain` : text, tile, mood });
  switch (ph.type) {
    case 'order': return w('Siapa mulai duluan?', `${x.name}, tekan Tentukan urutan di HP`);
    case 'preRoll':
      if (x.inJail) return w(`${x.name} di penjara`, x.jailTurns ? `Sudah gagal ${x.jailTurns} dari 3. Sedang memilih cara keluar` : 'Sedang memilih cara keluar', null, 'sad');
      return s.extraRoll ? w(turn, s.doubles === 2 ? 'Kembar dua kali! Sekali lagi masuk penjara' : 'Angka kembar! Kocok dadu sekali lagi', null, 'happy') : w(turn, 'Kocok dadu di HP');
    case 'buy': return w(turn, `Beli ${prop(ph.tile).name} seharga ${dollar(prop(ph.tile).price)}?`, ph.tile);
    case 'build': return w(turn, `Bangun ${s.holdings[ph.tile]!.houses === 4 ? 'hotel' : 'rumah'} di ${prop(ph.tile).name}?`, ph.tile);
    case 'travel': return w(turn, 'Parkir Bebas. Sedang memilih mau pergi ke mana');
    case 'debt': return w(`${x.name} kurang uang`, `Harus membayar ${dollar(ph.debt.amount)}, uangnya ${dollar(x.cash)}. Sedang memilih yang dijual`, null, 'sad');
    case 'trade': return w(`${x.name} ditawari tukar`, `Tawaran dari ${s.players[ph.offer.from]!.name}. Setuju atau tolak?`);
    default: return w(turn, '');
  }
}
