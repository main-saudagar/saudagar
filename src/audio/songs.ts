/** Lagu asli game ini, ditulis sebagai deretan nada. Satu huruf = seperdelapan ketuk; huruf besar satu oktaf lebih tinggi, w x y = sol la si rendah, r/s = sol kres. */
export type SongName = 'lobby' | 'main' | 'akhir' | 'menang';
type Lead = 'bell' | 'flute' | 'pluck';
export interface Section { chords: string; lead: Lead; tune: string }
export interface Song { bpm: number; swing: number; drums: 0 | 1 | 2; form: string; sections: Record<string, Section> }

const SEMI: Record<string, number> = { w: -5, r: -4, x: -3, y: -1, c: 0, d: 2, e: 4, f: 5, g: 7, s: 8, a: 9, b: 11, C: 12, D: 14, E: 16, F: 17, G: 19, A: 21 };
/** Nomor nada MIDI, atau null untuk diam. */
export const note = (ch: string): number | null => (ch in SEMI ? 72 + SEMI[ch]! : null);
export const CHORDS: Record<string, readonly [number, number, number, number]> = {
  C: [48, 0, 4, 7], Dm: [50, 0, 3, 7], Em: [40, 0, 3, 7], E: [40, 0, 4, 7], F: [41, 0, 4, 7], G: [43, 0, 4, 7], Am: [45, 0, 3, 7],
};

export const SONGS: Record<SongName, Song> = {
  // Santai, seperti menunggu kapal berangkat.
  lobby: {
    bpm: 98, swing: 0.14, drums: 1, form: 'ABAC',
    sections: {
      A: { chords: 'C Am Dm G C Am F G', lead: 'bell', tune: 'g..e.g.. a..g.e.. f..a.f.d e.d.y... g..e.g.. C..a.g.. f.a.g.f. e.d.....' },
      B: { chords: 'F G Em Am Dm G C C', lead: 'flute', tune: 'a...C... b...g... g..e.g.b a....... f...a... g.f.d... e..g.... c.......' },
      C: { chords: 'F G C Am F G C G', lead: 'pluck', tune: 'c.f.a.f. d.g.b.g. e.g.C.g. e.a.C.a. c.f.a.C. b.g.d.g. e.g.C.E. D.b.g...' },
    },
  },
  // Berkeliling dunia: ringan, terus melangkah.
  main: {
    bpm: 116, swing: 0.08, drums: 2, form: 'AABCAB',
    sections: {
      A: { chords: 'C Am F G C Em F G', lead: 'bell', tune: 'e.ge.ga. g.ec.de. f.af.ga. g.fe.d.. e.ge.gC. b.ge.gb. a.gf.ed. d.efg...' },
      B: { chords: 'F G Em Am Dm G C C', lead: 'flute', tune: 'C..a.fa. b..g.dg. b.ag.eg. a...e.a. f.fe.df. g.gf.dy. e.gC.ge. c.......' },
      C: { chords: 'Am F C G Am F G G', lead: 'pluck', tune: 'aeCeaeCe afCfafCf gecegece gdydgdyd aeCeaeCe afCfafCf gdydgbDb D.b.g...' },
    },
  },
  // Ronde terakhir atau tinggal berdua: minor dan mendesak.
  akhir: {
    bpm: 132, swing: 0, drums: 2, form: 'ABAC',
    sections: {
      A: { chords: 'Am Am F G Am Am Dm E', lead: 'bell', tune: 'a.ea.Cb. a.e.c.e. f.af.Ca. g.bg.d.. a.ea.Cb. C.b.a.e. f.ed.fa. s.b.e...' },
      B: { chords: 'F G Am Am Dm E Am Am', lead: 'flute', tune: 'C...a... D...b... E..C.a.. e....... F..D.a.. E.D.b.s. a....... ........' },
      C: { chords: 'Dm Am E Am Dm Am E E', lead: 'pluck', tune: 'dfafdfaf eaCaeaCa esbsesbs eaCaeaCa dfafdfaf eaCaeaCa esbsebsb E...b...' },
    },
  },
  menang: {
    bpm: 124, swing: 0.06, drums: 2, form: 'AB',
    sections: {
      A: { chords: 'C F C G Am F G C', lead: 'bell', tune: 'c.eg.C.. a.CC.a.. g.eg.C.E D....... C.CE.C.. a.fa.C.. b.bD.b.g C...C...' },
      B: { chords: 'F C G Am F C G C', lead: 'flute', tune: 'a..C.a.. g..e.g.. b..D.b.. C....... a.C.F.C. E..C.g.. D.D.b.D. C.......' },
    },
  },
};
