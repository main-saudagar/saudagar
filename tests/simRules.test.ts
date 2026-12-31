import { it } from 'vitest';
import { play } from './simulate';
it('semua kombinasi sakelar berjalan tanpa error', () => {
  for (let i = 0; i < 160; i++) {
    play(i, [2, 4, 8][i % 3]!, i % 2 ? 'cepat' : 'klasik', { fullGroup: !(i & 2), lapFirst: !!(i & 4), trade: !(i & 8) });
  }
}, 600_000);
