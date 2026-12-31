import { describe, expect, it } from 'vitest';
import { BOARD, GROUP_TILES, PROPERTIES } from '../src/engine/board';
import { CARDS, cardText, jailCardId } from '../src/engine/cards';
import { assertInvariants, createGame, reduce, RuleError } from '../src/engine/engine';
import { dollar } from '../src/engine/format';
import { canBuildAny, canTradeAny, rentOf, wealth, whyNotBuild } from '../src/engine/rules';
import type { DeckId, GameState, TradeOffer } from '../src/engine/types';
import { act, game, give, holdCard, houses, rig, roll, top } from './helpers';

const cash = (s: GameState) => s.players.map((p) => p.cash);

describe('papan dan format', () => {
  it('punya 40 petak dan 28 properti', () => {
    expect(BOARD.map((t) => t.id)).toEqual(Array.from({ length: 40 }, (_, i) => i));
    expect(PROPERTIES).toHaveLength(28);
    expect(GROUP_TILES.transport).toEqual([5, 15, 25, 35]);
  });
  it('menulis uang', () => {
    expect([600, 1000, 1250, 15000, 0, -150].map(dollar)).toEqual(['$600', '$1.000', '$1.250', '$15.000', '$0', '-$150']);
  });
});

describe('giliran', () => {
  it('mengurutkan dari dadu tertinggi, yang seri melempar ulang', () => {
    for (let seed = 0; seed < 200; seed++) {
      const g = createGame(Array.from({ length: 8 }, (_, i) => ({ name: `${i}`, character: i, kind: 'ai' as const })), 'klasik', seed);
      const { state, events } = act(g, { type: 'ROLL_ORDER' });
      const first = events[0]!;
      if (first.type !== 'orderRolls') throw new Error();
      const sum = Object.fromEntries(first.rolls.map((r) => [r.player, r.dice[0] + r.dice[1]]));
      const sums = state.order.map((p) => sum[p]!);
      expect(sums).toEqual([...sums].sort((a, b) => b - a));
      expect([...state.order].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(events.filter((e) => e.type === 'orderRolls').length > 1).toBe(new Set(sums).size < 8);
    }
  });
  it('state asal tidak berubah dan bisa di-JSON-kan', () => {
    const s = rig(game(), 1, 2);
    const before = JSON.stringify(s);
    const { state } = act(s, { type: 'ROLL' });
    expect(JSON.stringify(s)).toBe(before);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
  it('menolak aksi pemain lain', () => {
    expect(() => reduce(game(), { type: 'ROLL', player: 1 })).toThrow(RuleError);
  });
  it('modal awal $15.000; lewat dan berhenti di MULAI memberi $2.000', () => {
    expect(cash(game())).toEqual([15000, 15000, 15000]);
    for (const [pos, to] of [[37, 0], [38, 1]] as const) {
      expect(roll(game(), pos, 1, 2).state.players[0]).toMatchObject({ pos: to, cash: 17000 });
    }
  });
  it('bukan kembar: giliran langsung pindah', () => {
    const s = roll(game(), 7, 1, 2).state; // Hanya mampir
    expect(s).toMatchObject({ turnIdx: 1, phase: { type: 'preRoll' } });
    expect(cash(s)).toEqual([15000, 15000, 15000]);
  });
  it('kembar melempar lagi; yang ketiga langsung masuk penjara tanpa jalan', () => {
    let s = game();
    for (let i = 0; i < 2; i++) {
      s = roll(s, 0, 5, 5).state; // Hanya mampir
      expect(s).toMatchObject({ turnIdx: 0, extraRoll: true, phase: { type: 'preRoll' } });
      expect(s.players[0]).toMatchObject({ pos: 10, inJail: false, cash: 15000 });
    }
    expect(roll(structuredClone(s), 7, 1, 2).state).toMatchObject({ turnIdx: 1, doubles: 0 });
    const r = roll(s, 38, 4, 4); // Tidak lewat MULAI, jadi tanpa $2.000
    expect(r.events.map((e) => e.type)).toEqual(['dice', 'jailed', 'turn']);
    expect(r.events[1]).toMatchObject({ from: 38, why: 'doubles' });
    expect(r.state.players[0]).toMatchObject({ pos: 10, inJail: true, cash: 15000 });
    expect(r.state).toMatchObject({ turnIdx: 1, doubles: 0, extraRoll: false, phase: { type: 'preRoll' } });
  });
  it('hitungan kembar mulai dari nol lagi di giliran berikutnya', () => {
    let s = roll(roll(game(2), 0, 5, 5).state, 0, 5, 5).state;
    s = roll(s, 7, 1, 2).state; s = roll(s, 7, 1, 2).state;
    expect(roll(s, 0, 5, 5).state).toMatchObject({ turnIdx: 0, doubles: 1, extraRoll: true });
  });
});

describe('mendarat', () => {
  const atLima = () => roll(game(), 0, 2, 4).state;
  it('beli kota, pelabuhan, dan perusahaan', () => {
    for (const [pos, tile, price] of [[3, 6, 1000], [2, 5, 2000], [9, 12, 1500]] as const) {
      const asked = roll(game(), pos, 1, 2).state;
      expect(asked.phase).toEqual({ type: 'buy', tile });
      const s = act(asked, { type: 'BUY' }).state;
      expect(s.holdings[tile]!.owner).toBe(0);
      expect(s.players[0]!.cash).toBe(15000 - price);
      expect(s.turnIdx).toBe(1);
    }
  });
  it('lewati: tetap dijual untuk pendarat berikutnya', () => {
    const s = act(atLima(), { type: 'DECLINE' }).state;
    expect(s.holdings[6]!.owner).toBeNull();
    expect(s).toMatchObject({ turnIdx: 1, phase: { type: 'preRoll' } });
    expect(roll(s, 0, 2, 4).state.phase).toEqual({ type: 'buy', tile: 6 });
  });
  it('beli dari lemparan kembar: lempar lagi setelahnya', () => {
    const s = act(roll(game(), 0, 3, 3).state, { type: 'BUY' }).state;
    expect(s).toMatchObject({ turnIdx: 0, phase: { type: 'preRoll' }, extraRoll: true });
  });
  it('tidak bisa membeli tanpa uang cukup', () => {
    const s = atLima();
    s.players[0]!.cash = 999;
    expect(() => act(s, { type: 'BUY' })).toThrow('Uang tidak cukup');
  });
  it('pelabuhan sendiri: tidak ada pembayaran atau pilihan', () => {
    const g = game();
    give(g, 0, 5);
    const s = roll(g, 2, 1, 2).state;
    expect(cash(s)).toEqual([15000, 15000, 15000]);
    expect(s.turnIdx).toBe(1);
  });
  it('pajak $2.000 dan $1.000', () => {
    expect(roll(game(), 1, 1, 2).state.players[0]!.cash).toBe(13000);
    expect(roll(game(), 35, 1, 2).state.players[0]!.cash).toBe(14000);
  });
});

describe('sewa', () => {
  it('kota: dasar, wilayah lengkap 2×, bangunan sesuai tabel', () => {
    const s = game();
    give(s, 1, 1);
    expect(rentOf(s, 1)).toBe(20);
    give(s, 1, 3);
    expect(rentOf(s, 3)).toBe(80);
    [100, 300, 900, 1600, 2500].forEach((rent, i) => { houses(s, { 1: i + 1 }); expect(rentOf(s, 1)).toBe(rent); });
    expect(rentOf(s, 3)).toBe(80);
  });
  it('transportasi dan perusahaan', () => {
    const s = game();
    [5, 15, 25, 35].forEach((t, i) => { give(s, 1, t); expect(rentOf(s, 5)).toBe([250, 500, 1000, 2000][i]); });
    give(s, 1, 12);
    expect(cash(roll(structuredClone(s), 3, 4, 5).state)).toEqual([14640, 15360, 15000]);
    give(s, 1, 28);
    expect(cash(roll(s, 3, 4, 5).state)).toEqual([14100, 15900, 15000]);
  });
  it('ditagih otomatis, juga saat pemilik di penjara', () => {
    const s = game();
    give(s, 1, 6);
    s.players[1]!.inJail = true;
    expect(cash(roll(s, 0, 2, 4).state)).toEqual([14940, 15060, 15000]);
  });
});

describe('rumah dan hotel dengan wilayah lengkap', () => {
  it('butuh wilayah lengkap, bebas memilih kota dan jumlah', () => {
    let s = game(3, { fullGroup: true });
    give(s, 0, 6, 8);
    expect(whyNotBuild(s, 0, 6)).toBe('Wilayah belum lengkap');
    expect(canBuildAny(s, 0)).toBe(false);
    give(s, 0, 9);
    for (let i = 0; i < 5; i++) s = act(s, { type: 'BUILD', tile: 8 }).state;
    expect([6, 8, 9].map((t) => s.holdings[t]!.houses)).toEqual([0, 5, 0]);
    expect(s.players[0]!.cash).toBe(15000 - 5 * 500);
    expect(whyNotBuild(s, 0, 8)).toBe('Sudah hotel');
    expect(s.phase.type).toBe('preRoll');
    assertInvariants(s);
  });
  it('tidak ada batas stok: semua kota bisa hotel', () => {
    let s = game(3, { fullGroup: true });
    s.players[0]!.cash = 1_000_000;
    const cities = PROPERTIES.filter((t) => t.kind === 'city').map((t) => t.id);
    give(s, 0, ...cities);
    for (const t of cities) for (let i = 0; i < 5; i++) s = act(s, { type: 'BUILD', tile: t }).state;
    expect(cities.every((t) => s.holdings[t]!.houses === 5)).toBe(true);
  });
  it('hanya di giliran sendiri sebelum melempar, dengan uang cukup, dan hanya di kota', () => {
    const s = game(3, { fullGroup: true });
    give(s, 1, 1, 3); give(s, 0, 5, 15, 25, 35);
    expect(() => act(s, { type: 'BUILD', tile: 1 }, 1)).toThrow();
    expect(() => act(s, { type: 'BUILD', tile: 1 })).toThrow('Bukan milikmu');
    expect(() => act(s, { type: 'BUILD', tile: 5 })).toThrow('Hanya kota');
    give(s, 0, 1, 3);
    s.players[0]!.cash = 499;
    expect(() => act(s, { type: 'BUILD', tile: 1 })).toThrow('Uang tidak cukup');
    s.players[0]!.cash = 5000;
    expect(() => act(roll(s, 3, 1, 2).state, { type: 'BUILD', tile: 1 })).toThrow('sebelum melempar');
  });
});

describe('penjara', () => {
  const jailed = (turns = 0) => {
    const s = game();
    Object.assign(s.players[0]!, { pos: 10, inJail: true, jailTurns: turns });
    return s;
  };
  it('petak Masuk Penjara: tanpa $2.000, giliran selesai walau kembar', () => {
    const r = roll(game(), 26, 2, 2).state;
    expect(r.players[0]).toMatchObject({ pos: 10, inJail: true, cash: 15000 });
    expect(r.turnIdx).toBe(1);
  });
  it('bayar lalu melempar normal, kembar tetap dapat lemparan tambahan', () => {
    const s = act(jailed(), { type: 'PAY_JAIL' }).state;
    expect(s.players[0]).toMatchObject({ inJail: false, cash: 14500 });
    expect(s).toMatchObject({ turnIdx: 0, phase: { type: 'preRoll' } });
    const r = roll(s, 10, 5, 5).state;
    expect(r.players[0]!.pos).toBe(20);
    expect(r).toMatchObject({ turnIdx: 0, extraRoll: true });
  });
  it('tidak bisa membayar tanpa uang atau saat bebas', () => {
    const s = jailed();
    s.players[0]!.cash = 499;
    expect(() => act(s, { type: 'PAY_JAIL' })).toThrow('Uang tidak cukup');
    expect(() => act(game(), { type: 'PAY_JAIL' })).toThrow('Tidak di penjara');
  });
  it('kartu bebas penjara: gratis dan kembali ke dasar tumpukan', () => {
    const s = jailed();
    holdCard(s, 0, 'kesempatan');
    const r = act(s, { type: 'USE_JAIL_CARD' }).state;
    expect(r.decks.kesempatan.at(-1)).toBe(jailCardId('kesempatan'));
    expect(r.players[0]).toMatchObject({ cash: 15000, inJail: false, jailCards: [] });
    expect(r.phase.type).toBe('preRoll');
  });
  it('kembar: keluar dan jalan tanpa lemparan tambahan', () => {
    const r = roll(jailed(), 10, 5, 5).state;
    expect(r.players[0]).toMatchObject({ pos: 20, inJail: false, cash: 15000 });
    expect(r.extraRoll).toBe(false);
    expect(act(r, { type: 'DECLINE' }).state.turnIdx).toBe(1);
  });
  it('gagal: giliran selesai; gagal ketiga: keluar gratis lalu jalan', () => {
    const a = roll(jailed(), 10, 1, 2).state;
    expect(a.players[0]).toMatchObject({ pos: 10, inJail: true, jailTurns: 1, cash: 15000 });
    expect(a.turnIdx).toBe(1);
    expect(roll(jailed(2), 10, 1, 2).state.players[0]).toMatchObject({ pos: 13, inJail: false, jailTurns: 0, cash: 15000 });
  });
  it('gagal ketiga tanpa uang: tidak ditagih, langsung jalan', () => {
    const s = jailed(2);
    s.players[0]!.cash = 100;
    const r = roll(s, 10, 1, 2);
    expect(r.state.players[0]).toMatchObject({ pos: 13, inJail: false, bankrupt: false, cash: 100 });
    expect(r.events.some((e) => e.type === 'cash' || e.type === 'debt')).toBe(false);
  });
});

describe('tukar', () => {
  const offer = (give: Partial<TradeOffer['give']>, get: Partial<TradeOffer['get']>): TradeOffer =>
    ({ from: 0, to: 1, give: { cash: 0, tile: null, ...give }, get: { cash: 0, tile: null, ...get } });
  const setup = () => { const s = game(); give(s, 0, 1); give(s, 1, 5); return s; };
  it('satu properti dan uang untuk satu properti: setuju atau tolak', () => {
    const s = act(setup(), { type: 'PROPOSE_TRADE', offer: offer({ tile: 1, cash: 500 }, { tile: 5 }) }).state;
    expect(() => act(s, { type: 'ACCEPT_TRADE' }, 0)).toThrow();
    const no = act(s, { type: 'REJECT_TRADE' }).state;
    expect([no.holdings[1]!.owner, no.holdings[5]!.owner, no.phase.type]).toEqual([0, 1, 'preRoll']);
    const yes = act(s, { type: 'ACCEPT_TRADE' }).state;
    expect([yes.holdings[1]!.owner, yes.holdings[5]!.owner, yes.phase.type]).toEqual([1, 0, 'preRoll']);
    expect(cash(yes)).toEqual([14500, 15500, 15000]);
    expect(yes.turnIdx).toBe(0);
  });
  it('uang untuk properti', () => {
    const s = act(act(setup(), { type: 'PROPOSE_TRADE', offer: offer({ cash: 2000 }, { tile: 5 }) }).state, { type: 'ACCEPT_TRADE' }).state;
    expect(cash(s)).toEqual([13000, 17000, 15000]);
    expect(s.holdings[5]!.owner).toBe(0);
  });
  it('menolak tawaran kosong, sepihak, atau melebihi uang', () => {
    const bad = (o: TradeOffer, why: string) => expect(() => act(setup(), { type: 'PROPOSE_TRADE', offer: o })).toThrow(why);
    bad(offer({}, {}), 'Pilih properti dulu');
    bad(offer({ cash: 100 }, { cash: 100 }), 'Pilih properti dulu');
    bad(offer({}, { tile: 5 }), 'Pilih yang kamu beri');
    bad(offer({ tile: 1 }, {}), 'Pilih yang kamu minta');
    bad(offer({ cash: 15001 }, { tile: 5 }), 'tidak cukup');
    bad(offer({ tile: 5 }, { cash: 100 }), 'Pemilik sudah berubah');
  });
  it('kota di wilayah berbangunan tidak bisa ditukar', () => {
    const s = setup();
    give(s, 0, 3); houses(s, { 1: 1 });
    expect(() => act(s, { type: 'PROPOSE_TRADE', offer: offer({ tile: 3 }, { cash: 100 }) })).toThrow('Sudah ada bangunan');
  });
  it('hanya sebelum melempar dadu', () => {
    const s = roll(setup(), 3, 1, 2).state;
    expect(s.phase.type).toBe('buy');
    expect(() => act(s, { type: 'PROPOSE_TRADE', offer: offer({ tile: 1 }, { cash: 100 }) })).toThrow('sebelum melempar');
  });
});

describe('uang kurang', () => {
  /** Pemain 0 kena pajak $2.000 dengan uang $100. */
  const broke = (setup: (s: GameState) => void) => {
    const s = game(3, { fullGroup: true });
    s.players[0]!.cash = 100;
    setup(s);
    return roll(s, 1, 1, 2);
  };
  it('jual setengah harga; hotel = 5 rumah; bangunan sebelum tanahnya; lunas otomatis', () => {
    let s = broke((g) => { give(g, 0, 37); houses(g, { 37: 5 }); }).state;
    expect(s.phase).toMatchObject({ type: 'debt', debt: { debtor: 0, creditor: null, amount: 2000 } });
    s = act(s, { type: 'SELL', tile: 37 }).state;
    expect(s.holdings[37]).toEqual({ owner: 0, houses: 4 });
    expect(s.players[0]!.cash).toBe(1100);
    expect(s.phase.type).toBe('debt');
    s = act(s, { type: 'SELL', tile: 37 }).state;
    expect(s.players[0]!.cash).toBe(100);
    expect(s.turnIdx).toBe(1);
  });
  it('tanah yang terjual bisa dibeli siapa pun', () => {
    const r = act(broke((g) => give(g, 0, 39)).state, { type: 'SELL', tile: 39 }).state;
    expect(r.holdings[39]!.owner).toBeNull();
    expect(r.players[0]!.cash).toBe(100);
    expect(roll(r, 36, 1, 2).state.phase).toEqual({ type: 'buy', tile: 39 });
  });
  it('wilayah pecah: bangunan lain tetap berdiri dan ditagih, tetapi tidak bisa ditambah', () => {
    const s = broke((g) => { give(g, 0, 37, 39); houses(g, { 37: 2 }); });
    const r = act(s.state, { type: 'SELL', tile: 39 }).state;
    expect(r.holdings[37]).toEqual({ owner: 0, houses: 2 });
    expect(rentOf(r, 37)).toBe(5000);
    r.turnIdx = 0; r.players[0]!.cash = 9000;
    expect(whyNotBuild(r, 0, 37)).toBe('Wilayah belum lengkap');
    assertInvariants(r);
  });
  it('jual otomatis: secukupnya, dari yang termurah', () => {
    const s = broke((g) => { give(g, 0, 1, 3, 5, 39); houses(g, { 1: 2 }); }).state;
    const { state } = act(s, { type: 'SELL_AUTO' });
    // 2 rumah Nairobi (500), tanah Nairobi (300), Kairo (300), lalu Pelabuhan Singapura ($1.000).
    expect([1, 3, 5, 39].map((t) => state.holdings[t]!.owner)).toEqual([null, null, null, 0]);
    expect(state.players[0]!.cash).toBe(100 + 500 + 300 + 300 + 1000 - 2000);
    assertInvariants(state);
  });
  it('menjual ke bank hanya saat uang kurang', () => {
    const s = game();
    give(s, 0, 5);
    expect(() => act(s, { type: 'SELL', tile: 5 })).toThrow('saat uang kurang');
    expect(() => act(s, { type: 'SELL_AUTO' })).toThrow();
  });
});

describe('bangkrut dan pemenang', () => {
  it('sisa uang ke penagih, tanah kembali dijual, kartu kembali ke tumpukan', () => {
    const s = game();
    s.players[0]!.cash = 100;
    give(s, 0, 1, 3, 5); give(s, 1, 37, 39);
    houses(s, { 1: 1, 3: 1, 39: 5 });
    holdCard(s, 0, 'dana');
    const r = roll(s, 30, 4, 5).state; // New York, sewa $20.000
    expect(r.players[0]).toMatchObject({ bankrupt: true, cash: 0, jailCards: [] });
    // Sisa 100 + 2 rumah (500) + tanah (300 + 300 + 1000).
    expect(r.players[1]!.cash).toBe(15000 + 2200);
    expect([1, 3, 5].map((t) => r.holdings[t])).toEqual(Array(3).fill({ owner: null, houses: 0 }));
    expect(r.decks.dana).toHaveLength(10);
    expect(r).toMatchObject({ turnIdx: 1, phase: { type: 'preRoll' } });
    assertInvariants(r);
  });
  it('utang ke bank', () => {
    const s = game();
    s.players[0]!.cash = 100;
    const r = roll(s, 1, 1, 2).state;
    expect(cash(r)).toEqual([0, 15000, 15000]);
    expect(r.players[0]!.bankrupt).toBe(true);
  });
  it('aset pas-pasan: tidak bangkrut', () => {
    const s = game();
    s.players[0]!.cash = 1000;
    give(s, 0, 5);
    const r = act(roll(s, 1, 1, 2).state, { type: 'SELL_AUTO' }).state;
    expect(r.players[0]).toMatchObject({ cash: 0, bankrupt: false });
  });
  it('klasik: pemain terakhir menang', () => {
    const s = game(2);
    s.players[0]!.cash = 0;
    expect(roll(s, 1, 1, 2).state.phase).toEqual({ type: 'gameOver', winner: 1, ranking: [1, 0] });
  });
  it('cepat: terkaya setelah 20 ronde; klasik terus berjalan', () => {
    for (const mode of ['cepat', 'klasik'] as const) {
      const s = game(2, { mode });
      s.round = 20; s.turnIdx = 1;
      give(s, 0, 39); s.players[0]!.cash = 11100;
      const r = roll(s, 7, 1, 2).state;
      if (mode === 'cepat') expect(r.phase).toEqual({ type: 'gameOver', winner: 0, ranking: [0, 1] });
      else expect(r).toMatchObject({ round: 21, phase: { type: 'preRoll' } });
    }
  });
  it('kekayaan = uang + harga beli properti, rumah, dan hotel', () => {
    const s = game();
    give(s, 0, 1, 3, 5); houses(s, { 1: 5, 3: 2 });
    expect(wealth(s, 0)).toBe(15000 + 600 + 600 + 2000 + 7 * 500);
  });
});

describe('kartu', () => {
  it('isi kedua tumpukan tepat 10 kartu', () => {
    const texts = (d: DeckId) => CARDS[d].map((c) => cardText(c.effect));
    expect(texts('kesempatan')).toEqual(['Maju ke MULAI, terima $2.000', 'Maju ke New York', 'Maju ke Lima', 'Mundur 3 petak', 'Masuk penjara',
      'Bebas penjara (bisa disimpan)', 'Terima $1.500', 'Terima $500', 'Bayar $500', 'Bayar $150']);
    expect(texts('dana')).toEqual(['Maju ke MULAI, terima $2.000', 'Terima $2.000', 'Terima $1.000', 'Terima $500', 'Terima $200',
      'Terima $100 dari setiap pemain', 'Bebas penjara (bisa disimpan)', 'Masuk penjara', 'Bayar $1.000', 'Bayar $500']);
  });
  /** Pemain 0 mendarat di Kesempatan (7) atau Dana Umum (17) dan mengambil kartu bernomor `n`. */
  const draw = (deck: DeckId, n: number, setup: (s: GameState) => void = () => {}) => {
    const s = game();
    top(s, deck, n - 1);
    setup(s);
    return roll(s, deck === 'kesempatan' ? 4 : 14, 1, 2).state;
  };
  it('uang', () => {
    expect([7, 8, 9, 10].map((n) => draw('kesempatan', n).players[0]!.cash)).toEqual([16500, 15500, 14500, 14850]);
    expect([2, 3, 4, 5, 9, 10].map((n) => draw('dana', n).players[0]!.cash)).toEqual([17000, 16000, 15500, 15200, 14000, 14500]);
    expect(draw('dana', 2).decks.dana.at(-1)).toBe(1);
  });
  it('maju ke MULAI: $2.000 hanya sekali', () => {
    for (const d of ['kesempatan', 'dana'] as const) expect(draw(d, 1).players[0]).toMatchObject({ pos: 0, cash: 17000 });
  });
  it('maju: $2.000 hanya jika melewati MULAI, lalu petak tujuan dijalankan', () => {
    const ny = draw('kesempatan', 2, (s) => give(s, 1, 39));
    expect(ny.players[0]!.pos).toBe(39);
    expect(cash(ny)).toEqual([14500, 15500, 15000]);
    const lima = draw('kesempatan', 3);
    expect(lima.players[0]).toMatchObject({ pos: 6, cash: 17000 });
    expect(lima.phase).toEqual({ type: 'buy', tile: 6 });
  });
  it('mundur 3 petak menjalankan petak tujuan', () => {
    expect(draw('kesempatan', 4).players[0]).toMatchObject({ pos: 4, cash: 13000 });
  });
  it('masuk penjara', () => {
    for (const s of [draw('kesempatan', 5), draw('dana', 8)]) {
      expect(s.players[0]).toMatchObject({ pos: 10, inJail: true, cash: 15000 });
      expect(s.turnIdx).toBe(1);
    }
  });
  it('bebas penjara keluar dari tumpukan sampai dipakai', () => {
    for (const [d, n] of [['kesempatan', 6], ['dana', 7]] as const) {
      const s = draw(d, n);
      expect(s.players[0]!.jailCards).toEqual([d]);
      expect(s.decks[d]).toHaveLength(9);
      assertInvariants(s);
    }
  });
  it('terima dari setiap pemain; yang kurang menjual, yang habis bangkrut', () => {
    expect(cash(draw('dana', 6))).toEqual([15200, 14900, 14900]);
    let s = draw('dana', 6, (g) => { g.players[1]!.cash = 40; g.players[2]!.cash = 50; give(g, 2, 5); });
    expect(s.players[1]!.bankrupt).toBe(true);
    expect(s.phase).toMatchObject({ type: 'debt', debt: { debtor: 2, creditor: 0, amount: 100 } });
    s = act(s, { type: 'SELL', tile: 5 }).state;
    expect(cash(s)).toEqual([15140, 0, 950]);
    expect(s.turnIdx).toBe(2);
  });
});

describe('membangun saat mendarat lagi (aturan bawaan)', () => {
  /** Pemain 0 mendarat di Lima miliknya yang sudah punya `level` rumah. */
  const visit = (level: number, cash = 15000) => { const s = game(); give(s, 0, 6); houses(s, { 6: level }); s.players[0]!.cash = cash; return roll(s, 3, 1, 2).state; };
  it('pilih 1 sampai 4 rumah sekaligus, tanpa wilayah lengkap', () => {
    for (const count of [1, 2, 3, 4]) {
      const s = visit(0);
      expect(s.phase).toEqual({ type: 'build', tile: 6 });
      const { state, events } = act(s, { type: 'BUILD', tile: 6, count });
      expect(state.holdings[6]!.houses).toBe(count);
      expect(state.players[0]!.cash).toBe(15000 - count * 500);
      expect(state.turnIdx).toBe(1);
      expect(events.find((e) => e.type === 'level')).toMatchObject({ level: count, count });
      assertInvariants(state);
    }
  });
  it('tidak bisa melompat ke hotel, dan jumlahnya harus sah', () => {
    for (const count of [0, -1, 1.5, 5, NaN]) expect(() => act(visit(0), { type: 'BUILD', tile: 6, count })).toThrow('Jumlah rumah tidak sah');
    expect(() => act(visit(3), { type: 'BUILD', tile: 6, count: 2 })).toThrow('Jumlah rumah tidak sah');
    expect(() => act(visit(0, 1499), { type: 'BUILD', tile: 6, count: 3 })).toThrow('Uang tidak cukup');
  });
  it('hotel baru di kunjungan setelah 4 rumah', () => {
    const four = act(visit(1), { type: 'BUILD', tile: 6, count: 3 }).state;
    expect(four.holdings[6]!.houses).toBe(4);
    expect(four.phase.type).toBe('preRoll');
    four.turnIdx = 0;
    const again = roll(four, 3, 1, 2).state;
    expect(again.phase).toEqual({ type: 'build', tile: 6 });
    expect(act(again, { type: 'BUILD', tile: 6 }).state.holdings[6]!.houses).toBe(5);
  });
  it('tidak ditawarkan saat baru membeli, sudah hotel, uang kurang, atau di pelabuhan', () => {
    const bought = act(roll(game(), 3, 1, 2).state, { type: 'BUY' }).state;
    expect(bought).toMatchObject({ turnIdx: 1, phase: { type: 'preRoll' } });
    expect(visit(5).phase.type).toBe('preRoll');
    expect(visit(0, 499).phase.type).toBe('preRoll');
    const s = game(); give(s, 0, 5);
    expect(roll(s, 2, 1, 2).state.phase.type).toBe('preRoll');
  });
  it('hanya kota tempat mendarat, bukan sebelum melempar, dan boleh dilewati', () => {
    const full = game(); give(full, 0, 6, 8, 9);
    expect(canBuildAny(full, 0)).toBe(false);
    expect(() => act(full, { type: 'BUILD', tile: 6 })).toThrow('Hanya saat mendarat');
    expect(() => act(visit(0), { type: 'BUILD', tile: 8 })).toThrow();
    const skipped = act(visit(0), { type: 'DECLINE' }).state;
    expect([skipped.holdings[6]!.houses, skipped.turnIdx]).toEqual([0, 1]);
  });
});

describe('Parkir Bebas', () => {
  const parked = (edit: (s: GameState) => void = () => {}, ...dice: number[]) => { const s = game(); edit(s); const d = dice.length ? dice : [1, 2]; return roll(s, 20 - d[0]! - d[1]!, ...d).state; };
  it('memilih tujuan, lalu petak tujuan dijalankan', () => {
    const s = parked();
    expect(s.phase).toEqual({ type: 'travel', tile: 20 });
    const tokyo = act(s, { type: 'TRAVEL', tile: 29 }).state;
    expect(tokyo.players[0]).toMatchObject({ pos: 29, cash: 15000 });
    expect(tokyo.phase).toEqual({ type: 'buy', tile: 29 });
    const rent = act(parked((g) => give(g, 1, 39)), { type: 'TRAVEL', tile: 39 }).state;
    expect(cash(rent)).toEqual([14500, 15500, 15000]);
    expect(rent.turnIdx).toBe(1);
  });
  it('lewat atau berhenti di MULAI mendapat $2.000', () => {
    expect(act(parked(), { type: 'TRAVEL', tile: 0 }).state.players[0]).toMatchObject({ pos: 0, cash: 17000 });
    expect(act(parked(), { type: 'TRAVEL', tile: 6 }).state.players[0]).toMatchObject({ pos: 6, cash: 17000 });
  });
  it('boleh tetap di tempat; kembar tetap mendapat lemparan tambahan', () => {
    expect(act(parked(), { type: 'DECLINE' }).state).toMatchObject({ turnIdx: 1, phase: { type: 'preRoll' } });
    const s = act(parked(() => {}, 5, 5), { type: 'TRAVEL', tile: 10 }).state;
    expect(s).toMatchObject({ turnIdx: 0, extraRoll: true, phase: { type: 'preRoll' } });
    expect(s.players[0]).toMatchObject({ pos: 10, inJail: false });
  });
  it('menolak petak yang tidak sah atau di luar gilirannya', () => {
    for (const tile of [20, 30, -1, 40, 1.5]) expect(() => act(parked(), { type: 'TRAVEL', tile })).toThrow('Tidak bisa ke petak itu');
    expect(() => act(game(), { type: 'TRAVEL', tile: 5 })).toThrow('Hanya saat berhenti');
  });
});

describe('sakelar aturan', () => {
  it('awal: bangun saat mendarat, putaran pertama belum boleh membeli, tukar nyala', () => {
    expect(game().rules).toEqual({ fullGroup: false, lapFirst: true, trade: true });
  });
  it('wilayah lengkap nyala: mendarat di kota sendiri tidak menawarkan bangun', () => {
    const s = game(3, { fullGroup: true });
    give(s, 0, 6, 8, 9);
    expect(roll(s, 3, 1, 2).state).toMatchObject({ turnIdx: 1, phase: { type: 'preRoll' } });
  });
  it('putaran pertama belum boleh membeli; mulai putaran kedua boleh', () => {
    const r = roll(game(3, { lapped: false }), 3, 1, 2);
    expect(r.state).toMatchObject({ turnIdx: 1, phase: { type: 'preRoll' } });
    expect(r.events.some((e) => e.type === 'notYet')).toBe(true);
    const s = roll(game(3, { lapped: false }), 38, 1, 2).state; // lewat MULAI, tiba di Nairobi
    expect(s.phase).toEqual({ type: 'buy', tile: 1 });
    const later = act(s, { type: 'DECLINE' }).state;
    later.turnIdx = 0;
    expect(roll(later, 3, 1, 2).state.phase).toEqual({ type: 'buy', tile: 6 });
  });
  it('putaran pertama lewat Parkir Bebas: baru boleh membeli jika perjalanannya melewati MULAI', () => {
    const s = roll(game(3, { lapped: false }), 17, 1, 2).state;
    expect(act(s, { type: 'TRAVEL', tile: 29 }).state).toMatchObject({ turnIdx: 1, phase: { type: 'preRoll' } });
    expect(act(s, { type: 'TRAVEL', tile: 6 }).state.phase).toEqual({ type: 'buy', tile: 6 });
  });
  it('sakelar putaran pertama mati: boleh membeli sejak awal', () => {
    expect(roll(game(3, { lapped: false, lapFirst: false }), 3, 1, 2).state.phase.type).toBe('buy');
  });
  it('tukar mati: tombol hilang dan tawaran ditolak; nyala: muncul bila ada yang bisa ditukar', () => {
    const offer: TradeOffer = { from: 0, to: 1, give: { cash: 100, tile: null }, get: { cash: 0, tile: 5 } };
    const off = game(3, { trade: false }); give(off, 1, 5);
    expect(canTradeAny(off, 0)).toBe(false);
    expect(() => act(off, { type: 'PROPOSE_TRADE', offer })).toThrow('dimatikan');
    const on = game();
    expect(canTradeAny(on, 0)).toBe(false);
    give(on, 1, 5);
    expect(canTradeAny(on, 0)).toBe(true);
    expect(act(on, { type: 'PROPOSE_TRADE', offer }).state.phase.type).toBe('trade');
  });
});
