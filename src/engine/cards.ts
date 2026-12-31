import { BOARD } from './board';
import { dollar } from './format';
import type { Card, CardEffect, DeckId } from './types';

type Row = [title: string, story: string, effect: CardEffect];
const money = (amount: number): CardEffect => ({ type: 'money', amount });

const KESEMPATAN: Row[] = [
  ['Penerbangan Tanpa Transit', 'Tidak ada antrean sama sekali. Kamu sampai curiga salah bandara.', { type: 'moveTo', tile: 0 }],
  ['Dipanggil ke Markas PBB', 'Katanya rapat penting. Ternyata cuma foto bersama.', { type: 'moveTo', tile: 39 }],
  ['Titip Selimut Alpaka', 'Ongkirnya lebih mahal dari selimutnya, jadi kamu jemput sendiri ke Lima.', { type: 'moveTo', tile: 6 }],
  ['Paspor Ketinggalan', 'Sudah sampai loket imigrasi baru sadar. Putar balik dulu.', { type: 'back', steps: 3 }],
  ['Parkir di Depan Pos', 'Petugasnya sedang minum kopi tepat di sebelah motormu.', { type: 'jail' }],
  ['Kenal Orang Dalam', 'Orang dalam warung depan lapas. Simpan kartu ini, siapa tahu perlu.', { type: 'jailFree' }],
  ['Videomu Viral', 'Joget sambil angkat galon ditonton sejuta orang. Sponsor berdatangan.', money(1500)],
  ['Menang Lomba 17-an', 'Juara makan kerupuk tiga tahun berturut-turut. Rahang baja.', money(500)],
  ['Kalah Taruhan Bola', 'Traktir satu tongkrongan. Mereka pesan yang paling mahal.', money(-500)],
  ['Helm Ketinggalan', 'Cuma ke warung depan, kok. Kata semua orang yang ditilang.', money(-150)],
];
const DANA: Row[] = [
  ['Pulang Kampung', 'Ibu sudah masak rendang. Tidak ada alasan untuk menunda.', { type: 'moveTo', tile: 0 }],
  ['Warisan Kakek', 'Di balik foto lama ada buku tabungan. Terima kasih, Kek!', money(2000)],
  ['Arisan Akhirnya Dapat', 'Setelah dua tahun setia hadir demi risolesnya.', money(1000)],
  ['Uang di Saku Celana', 'Rezeki anak saleh yang jarang mencuci baju.', money(500)],
  ['Cashback Berlapis', 'Belanja banyak demi hemat sedikit. Hitungannya jangan ditanya.', money(200)],
  ['Syukuran Ulang Tahun', 'Semua tamu bawa amplop. Nasi tumpengnya habis duluan.', { type: 'collectEach', amount: 100 }],
  ['Surat Sakti Pak RT', 'Dicap tiga kali, ditandatangani dua kali. Dijamin ampuh.', { type: 'jailFree' }],
  ['Salah Masuk Mobil', 'Warnanya sama, platnya beda, dan pemiliknya kurang humoris.', { type: 'jail' }],
  ['Musim Kondangan', 'Tujuh undangan dalam satu akhir pekan. Batikmu cuma dua.', money(-1000)],
  ['Servis Motor', 'Datang ganti oli, pulang ganti separuh mesin.', money(-500)],
];

const make = (deck: DeckId, rows: Row[]): Card[] =>
  rows.map(([title, story, effect], id) => ({ id, deck, title, story, effect }));
export const CARDS: Record<DeckId, readonly Card[]> = {
  kesempatan: make('kesempatan', KESEMPATAN),
  dana: make('dana', DANA),
};
export const jailCardId = (deck: DeckId): number => CARDS[deck].findIndex((c) => c.effect.type === 'jailFree');

/** Efek kartu dalam satu kalimat pendek. */
export function cardText(e: CardEffect): string {
  switch (e.type) {
    case 'moveTo': return e.tile === 0 ? 'Maju ke MULAI, terima $2.000' : `Maju ke ${BOARD[e.tile]!.name}`;
    case 'back': return `Mundur ${e.steps} petak`;
    case 'jail': return 'Masuk penjara';
    case 'jailFree': return 'Bebas penjara (bisa disimpan)';
    case 'money': return e.amount > 0 ? `Terima ${dollar(e.amount)}` : `Bayar ${dollar(-e.amount)}`;
    case 'collectEach': return `Terima ${dollar(e.amount)} dari setiap pemain`;
  }
}
