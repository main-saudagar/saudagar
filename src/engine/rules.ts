/** Pembaca state murni: dipakai engine, AI, dan UI. `whyNot…` mengembalikan alasan, atau null bila boleh. */
import { BOARD, GROUP_NAME, GROUP_TILES, JAIL_FINE, PARKING_TILE, PROPERTIES, TRANSPORT_RENT, isProperty, prop } from './board';
import type { GameState, GroupId, TradeOffer, TradeSide } from './types';

export const currentPlayer = (s: GameState): number => s.order[s.turnIdx]!;
export const alive = (s: GameState): number[] => s.players.filter((p) => !p.bankrupt).map((p) => p.id);
export const ownedBy = (s: GameState, p: number): number[] =>
  PROPERTIES.filter((t) => s.holdings[t.id]!.owner === p).map((t) => t.id);
export const countOwned = (s: GameState, p: number, g: GroupId): number =>
  GROUP_TILES[g].filter((t) => s.holdings[t]!.owner === p).length;
export const ownsGroup = (s: GameState, p: number, g: GroupId): boolean => countOwned(s, p, g) === GROUP_TILES[g].length;
export const groupHasBuildings = (s: GameState, g: GroupId): boolean => GROUP_TILES[g].some((t) => s.holdings[t]!.houses > 0);

/** Siapa yang harus mengambil keputusan saat ini. */
export function actor(s: GameState): number | null {
  switch (s.phase.type) {
    case 'gameOver': return null;
    case 'order': return s.players[0]!.id;
    case 'debt': return s.phase.debt.debtor;
    case 'trade': return s.phase.offer.to;
    default: return currentPlayer(s);
  }
}

/** Sewa yang akan ditagih; perusahaan memakai jumlah mata dadu. */
export function rentOf(s: GameState, tile: number, diceSum = 7): number {
  const t = BOARD[tile]!;
  if (!isProperty(t)) return 0;
  const h = s.holdings[tile]!;
  if (h.owner === null) return 0;
  const n = countOwned(s, h.owner, t.group);
  if (t.kind === 'transport') return TRANSPORT_RENT[n]!;
  if (t.kind !== 'city') return diceSum * (n === 2 ? 100 : 40);
  if (h.houses > 0) return t.rent[h.houses]!;
  return t.rent[0]! * (n === GROUP_TILES[t.group].length ? 2 : 1);
}

/** Harga beli tanah dan semua bangunan pemain. Bank membelinya kembali separuh. */
export function assetValue(s: GameState, p: number): number {
  return ownedBy(s, p).reduce((a, id) => {
    const t = prop(id);
    return a + t.price + (t.kind === 'city' ? s.holdings[id]!.houses * t.houseCost : 0);
  }, 0);
}
export const wealth = (s: GameState, p: number): number => s.players[p]!.cash + assetValue(s, p);

/** Uang dari menjual satu hal berikutnya di petak ini: satu rumah, atau tanahnya jika sudah kosong. */
export function saleValue(s: GameState, tile: number): number {
  const t = prop(tile);
  return (t.kind === 'city' && s.holdings[tile]!.houses > 0 ? t.houseCost : t.price) / 2;
}
export function whyNotSell(s: GameState, p: number, tile: number): string | null {
  if (s.phase.type !== 'debt' || s.phase.debt.debtor !== p) return 'Hanya bisa menjual saat uang kurang';
  return s.holdings[tile]?.owner === p ? null : 'Bukan milikmu';
}
export const cheapestSale = (s: GameState, p: number): number =>
  ownedBy(s, p).reduce((a, b) => (saleValue(s, b) < saleValue(s, a) ? b : a));

const beforeRoll = (s: GameState, p: number): boolean => s.phase.type === 'preRoll' && currentPlayer(s) === p;

/** Paling banyak rumah yang boleh dibangun sekali jalan: sampai 4 rumah, atau satu langkah menjadi hotel. */
export function buildRoom(s: GameState, tile: number): number {
  const { houses } = s.holdings[tile]!;
  return houses >= 5 ? 0 : houses === 4 || s.rules.fullGroup ? 1 : 4 - houses;
}
export function whyNotBuild(s: GameState, p: number, tile: number, count = 1): string | null {
  const t = BOARD[tile]!;
  if (t.kind !== 'city') return 'Hanya kota yang bisa dibangun';
  if (s.holdings[tile]!.owner !== p) return 'Bukan milikmu';
  if (s.rules.fullGroup) {
    if (!beforeRoll(s, p)) return 'Hanya sebelum melempar dadu';
    if (!ownsGroup(s, p, t.group)) return 'Wilayah belum lengkap';
  } else if (s.phase.type !== 'build' || s.phase.tile !== tile || currentPlayer(s) !== p) return 'Hanya saat mendarat di kota ini';
  if (s.holdings[tile]!.houses >= 5) return 'Sudah hotel';
  if (!Number.isInteger(count) || count < 1 || count > buildRoom(s, tile)) return 'Jumlah rumah tidak sah';
  return s.players[p]!.cash < t.houseCost * count ? 'Uang tidak cukup' : null;
}
export const canBuildAny = (s: GameState, p: number): boolean => ownedBy(s, p).some((t) => !whyNotBuild(s, p, t));

/** Dari Parkir Bebas boleh ke petak mana pun kecuali petak itu sendiri dan Masuk Penjara. */
export function whyNotTravel(s: GameState, p: number, tile: number): string | null {
  if (s.phase.type !== 'travel' || currentPlayer(s) !== p) return 'Hanya saat berhenti di Parkir Bebas';
  const t = BOARD[tile];
  return !t || tile === PARKING_TILE || t.kind === 'gotojail' ? 'Tidak bisa ke petak itu' : null;
}

export function whyNotPayJail(s: GameState, p: number): string | null {
  if (!beforeRoll(s, p) || !s.players[p]!.inJail) return 'Tidak di penjara';
  return s.players[p]!.cash < JAIL_FINE ? 'Uang tidak cukup' : null;
}

/** Alasan properti tidak bisa ditukar oleh pemiliknya. */
export function whyNotTradeTile(s: GameState, owner: number, tile: number): string | null {
  const t = BOARD[tile]!;
  if (!isProperty(t) || s.holdings[tile]!.owner !== owner) return 'Pemilik sudah berubah';
  return groupHasBuildings(s, t.group) ? `Sudah ada bangunan di ${GROUP_NAME[t.group]}` : null;
}
/** Tombol Tukar hanya muncul bila ada properti yang memang bisa ditukar. */
export const canTradeAny = (s: GameState, p: number): boolean =>
  s.rules.trade && beforeRoll(s, p) && alive(s).some((o) => ownedBy(s, o).some((t) => !whyNotTradeTile(s, o, t)));

export function whyNotTrade(s: GameState, o: TradeOffer): string | null {
  if (!s.rules.trade) return 'Tukar dimatikan di Aturan';
  if (!beforeRoll(s, o.from)) return 'Hanya sebelum melempar dadu';
  return tradeProblem(s, o);
}
export function tradeProblem(s: GameState, o: TradeOffer): string | null {
  const a = s.players[o.from];
  const b = s.players[o.to];
  if (!a || !b || o.from === o.to || a.bankrupt || b.bankrupt) return 'Lawan tukar tidak sah';
  for (const [side, who] of [[o.give, a], [o.get, b]] as const) {
    if (!Number.isInteger(side.cash) || side.cash < 0) return 'Jumlah tidak sah';
    if (side.cash > who.cash) return `Uang ${who.name} tidak cukup`;
    const why = side.tile === null ? null : whyNotTradeTile(s, who.id, side.tile);
    if (why) return why;
  }
  if (o.give.tile === null && o.get.tile === null) return 'Pilih properti dulu';
  const empty = (x: TradeSide) => x.cash === 0 && x.tile === null;
  if (empty(o.give)) return 'Pilih yang kamu beri';
  return empty(o.get) ? 'Pilih yang kamu minta' : null;
}
