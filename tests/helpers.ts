import { createGame, reduce } from '../src/engine/engine';
import { DEFAULT_RULES } from '../src/engine/board';
import { jailCardId } from '../src/engine/cards';
import { nextRandom } from '../src/engine/rng';
import type { ActionBody, DeckId, GameState, HouseRules, Mode } from '../src/engine/types';
import { actor } from '../src/engine/rules';

/** Aturan bawaan. Semua pemain dianggap sudah menyelesaikan putaran pertama, kecuali `lapped: false`. */
export function game(n = 3, { mode = 'klasik' as Mode, lapped = true, ...rules }: { mode?: Mode; lapped?: boolean } & Partial<HouseRules> = {}): GameState {
  const s = createGame(Array.from({ length: n }, (_, i) => ({ name: `P${i}`, character: i, kind: 'ai' as const })), mode, 7, { ...DEFAULT_RULES, ...rules });
  s.phase = { type: 'preRoll' };
  for (const p of s.players) p.lapped = lapped;
  return s;
}
/** Cari seed RNG yang menghasilkan deretan mata dadu tertentu. */
export function rig(s: GameState, ...dice: number[]): GameState {
  for (let seed = 1; seed < 5_000_000; seed++) {
    const r = { rng: seed };
    if (dice.every((d) => 1 + Math.floor(nextRandom(r) * 6) === d)) { s.rng = seed; return s; }
  }
  throw new Error('seed tidak ketemu');
}
export const act = (s: GameState, a: ActionBody, player = actor(s)!) => reduce(s, { ...a, player });
/** Pemain giliran berada di `pos`, lalu melempar `dice`. */
export function roll(s: GameState, pos: number, ...dice: number[]) {
  s.players[s.order[s.turnIdx]!]!.pos = pos;
  return act(rig(s, ...dice), { type: 'ROLL' });
}
export const give = (s: GameState, p: number, ...tiles: number[]) => tiles.forEach((t) => { s.holdings[t]!.owner = p; });
export function houses(s: GameState, levels: Record<number, number>) {
  for (const [t, l] of Object.entries(levels)) s.holdings[Number(t)]!.houses = l;
}
/** Letakkan kartu di puncak tumpukan. */
export function top(s: GameState, deck: DeckId, card: number) {
  s.decks[deck] = [card, ...s.decks[deck].filter((c) => c !== card)];
}
/** Berikan kartu bebas penjara dari tumpukannya. */
export function holdCard(s: GameState, p: number, deck: DeckId) {
  s.players[p]!.jailCards.push(deck);
  s.decks[deck] = s.decks[deck].filter((c) => c !== jailCardId(deck));
}
