import { expect } from 'vitest';
import { decide } from '../src/ai/ai';
import { DEFAULT_RULES } from '../src/engine/board';
import { assertInvariants, createGame, reduce } from '../src/engine/engine';
import type { HouseRules, Mode } from '../src/engine/types';

const MAX_ROUNDS = 500;
const SEATS = [2, 4, 8] as const;

/** Main sampai selesai atau melewati 500 ronde. Melempar error bila state rusak atau giliran macet. */
export function play(seed: number, n: number, mode: Mode, rules: HouseRules = DEFAULT_RULES) {
  let s = createGame(Array.from({ length: n }, (_, i) => ({ name: `P${i}`, character: i, kind: 'ai' as const })), mode, seed, rules);
  let steps = 0;
  let turn = '';
  while (s.phase.type !== 'gameOver' && s.round <= MAX_ROUNDS) {
    const now = `${s.round}/${s.turnIdx}`;
    steps = now === turn ? steps + 1 : 0;
    turn = now;
    if (steps > 300) throw new Error(`macet: seed ${seed}, giliran ${now}, ${JSON.stringify(s.phase)}`);
    s = reduce(s, decide(s)).state;
    assertInvariants(s);
  }
  return { rounds: s.round, done: s.phase.type === 'gameOver' };
}
/** 1.000 permainan Cepat dan 1.000 Klasik, dibagi 8 berkas supaya berjalan paralel. */
export function batch(part: number) {
  const tally: Record<string, { main: number; belum: number }> = {};
  for (let seed = part * 125; seed < part * 125 + 125; seed++) {
    const n = SEATS[seed % 3]!;
    const quick = play(seed, n, 'cepat');
    expect(quick.done).toBe(true);
    expect(quick.rounds).toBeLessThanOrEqual(20);
    const t = (tally[`${n} pemain`] ??= { main: 0, belum: 0 });
    t.main++;
    if (!play(seed, n, 'klasik').done) t.belum++;
  }
  console.log(`bagian ${part}: 125 Cepat selesai; Klasik ${JSON.stringify(tally)}`);
}
