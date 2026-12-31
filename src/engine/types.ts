export type GroupId =
  | 'afrika' | 'amsel' | 'asean' | 'asiabarat' | 'oseania' | 'astim' | 'eropa' | 'amut'
  | 'transport' | 'utility';
export type DeckId = 'kesempatan' | 'dana';

export type Tile =
  | { id: number; kind: 'city'; name: string; group: GroupId; price: number; rent: readonly number[]; houseCost: number }
  | { id: number; kind: 'transport' | 'utility'; name: string; group: GroupId; price: number }
  | { id: number; kind: 'tax'; name: string; amount: number }
  | { id: number; kind: 'card'; name: string; deck: DeckId }
  | { id: number; kind: 'go' | 'jail' | 'parking' | 'gotojail'; name: string };
export type PropertyTile = Extract<Tile, { price: number }>;

export type CardEffect =
  | { type: 'moveTo'; tile: number }
  | { type: 'back'; steps: number }
  | { type: 'jail' }
  | { type: 'jailFree' }
  | { type: 'money'; amount: number }
  | { type: 'collectEach'; amount: number };
export interface Card { id: number; deck: DeckId; title: string; story: string; effect: CardEffect }

export interface PlayerSetup { name: string; character: number; kind: 'human' | 'ai' }
export interface Player extends PlayerSetup {
  id: number;
  cash: number;
  pos: number;
  inJail: boolean;
  /** Berapa kali gagal melempar kembar di penjara. */
  jailTurns: number;
  jailCards: DeckId[];
  /** Sudah pernah lewat atau berhenti di MULAI. */
  lapped: boolean;
  bankrupt: boolean;
  /** Urutan kebangkrutan: 1 = paling awal; 0 = belum. */
  outRank: number;
}
/** houses: 0–4 rumah, 5 = hotel */
export interface Holding { owner: number | null; houses: number }

/** Paling banyak satu properti dan/atau uang. */
export interface TradeSide { cash: number; tile: number | null }
export interface TradeOffer { from: number; to: number; give: TradeSide; get: TradeSide }

/** `jail` tidak dibuat lagi; hanya ada di simpanan lama yang berhenti saat menagih denda penjara. */
export type DebtReason = 'rent' | 'tax' | 'card' | 'jail';
export interface Debt { debtor: number; creditor: number | null; amount: number; reason: DebtReason; tile?: number }

export type Phase =
  | { type: 'order' }
  | { type: 'preRoll' }
  | { type: 'buy'; tile: number }
  /** Tawaran membangun saat mendarat lagi di kota sendiri (sakelar wilayah lengkap mati). */
  | { type: 'build'; tile: number }
  /** Di Parkir Bebas (`tile`): pilih petak tujuan. */
  | { type: 'travel'; tile: number }
  | { type: 'debt'; debt: Debt }
  | { type: 'trade'; offer: TradeOffer }
  | { type: 'gameOver'; winner: number; ranking: number[] };

export type Mode = 'klasik' | 'cepat';
export interface HouseRules {
  /** Nyala: membangun butuh satu wilayah lengkap. Mati: 1–4 rumah tiap mendarat lagi di kota sendiri, hotel pada kunjungan setelah 4 rumah. */
  fullGroup: boolean;
  /** Nyala: baru boleh membeli setelah melewati MULAI satu kali. */
  lapFirst: boolean;
  /** Nyala: boleh tukar antar pemain. */
  trade: boolean;
}
export interface GameState {
  version: 4;
  rng: number;
  mode: Mode;
  rules: HouseRules;
  round: number;
  players: Player[];
  /** Urutan main: daftar id pemain. */
  order: number[];
  turnIdx: number;
  holdings: Record<number, Holding>;
  decks: Record<DeckId, number[]>;
  dice: [number, number];
  /** Lemparan kembar terakhir memberi lemparan tambahan. */
  extraRoll: boolean;
  /** Berapa kali berturut-turut kembar pada giliran ini; yang ketiga masuk penjara. */
  doubles: number;
  turnOver: boolean;
  debts: Debt[];
  pendingMove: number | null;
  /** Petak yang menunggu keputusan beli, bangun, atau pilih tujuan. */
  pendingOffer: { type: 'buy' | 'build' | 'travel'; tile: number } | null;
  phase: Phase;
}

export type ActionBody =
  | { type: 'ROLL_ORDER' }
  | { type: 'ROLL' }
  | { type: 'PAY_JAIL' }
  | { type: 'USE_JAIL_CARD' }
  | { type: 'BUY' }
  | { type: 'DECLINE' }
  /** `count` rumah sekaligus, bawaan 1. */
  | { type: 'BUILD'; tile: number; count?: number }
  | { type: 'TRAVEL'; tile: number }
  | { type: 'SELL'; tile: number }
  | { type: 'SELL_AUTO' }
  | { type: 'PROPOSE_TRADE'; offer: TradeOffer }
  | { type: 'ACCEPT_TRADE' }
  | { type: 'REJECT_TRADE' };
export type Action = ActionBody & { player: number };

export type GameEvent =
  | { type: 'orderRolls'; rolls: { player: number; dice: [number, number] }[]; reroll: boolean }
  | { type: 'orderSet'; order: number[] }
  | { type: 'round'; round: number }
  | { type: 'turn'; player: number }
  | { type: 'dice'; player: number; dice: [number, number]; purpose: 'move' | 'jail'; doubles: number }
  | { type: 'move'; player: number; from: number; to: number; steps: number }
  | { type: 'cash'; player: number; delta: number; cash: number; reason: 'salary' | 'card' | 'jail' | 'tax' | 'buy' | 'sell' | 'bankrupt' }
  | { type: 'transfer'; from: number; to: number; amount: number; fromCash: number; toCash: number; reason: DebtReason | 'trade' | 'bankrupt'; tile?: number }
  | { type: 'owner'; tile: number; owner: number | null; how: 'buy' | 'trade' | 'sell' }
  | { type: 'groupComplete'; player: number; group: GroupId }
  | { type: 'jailed'; player: number; from: number; why: 'tile' | 'card' | 'doubles' }
  | { type: 'jailStay'; player: number; failed: number }
  | { type: 'jailFree'; player: number; how: 'pay' | 'card' | 'double' | 'served' }
  | { type: 'visit'; player: number; tile: number }
  | { type: 'card'; player: number; deck: DeckId; card: number }
  /** Belum boleh membeli karena belum melewati MULAI. */
  | { type: 'notYet'; player: number; tile: number }
  | { type: 'level'; tile: number; player: number; how: 'build' | 'sell'; level: number; count: number; amount: number; cash: number }
  /** Seluruh aset pemain bangkrut dijual sekaligus ke bank. */
  | { type: 'liquidate'; player: number; tiles: number[]; amount: number; cash: number }
  | { type: 'tradeOffer'; offer: TradeOffer }
  | { type: 'tradeResult'; offer: TradeOffer; accepted: boolean }
  | { type: 'debt'; debt: Debt }
  | { type: 'bankrupt'; player: number; creditor: number | null }
  | { type: 'gameOver'; winner: number; ranking: number[] };
