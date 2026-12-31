import { beforeAll, expect, it } from 'vitest';
import { correction, loadPhysics, simulate, turned, valueUp } from '../src/game3d/dice';

beforeAll(loadPhysics);
it('rekaman dadu selalu berhenti dengan angka dari engine di atas, di dalam nampan', () => {
  for (let n = 0; n < 36; n++) {
    const want = [1 + (n % 6), 1 + Math.floor(n / 6)];
    const take = simulate({ x: (n % 7) * 2 - 6, z: -((n * 3) % 9) });
    const end = take.frames.at(-1)!;
    end.forEach((f, i) => {
      const q = f.q.clone().multiply(correction(take.up[i]!, want[i]!, n));
      expect(valueUp(q)).toBe(want[i]);
      expect(Math.hypot(f.p.x, f.p.z)).toBeLessThan(2.05);
    });
    // Koreksi berupa putaran kubus yang sama di seluruh rekaman, jadi tak ada lompatan orientasi.
    for (let k = 1; k < take.frames.length; k++) expect(take.frames[k]![0].q.angleTo(take.frames[k - 1]![0].q)).toBeLessThan(1.2);
  }
});
it('rekaman yang diputar ke arah ayunan tetap memberi angka yang sama di dalam nampan', () => {
  for (let n = 0; n < 12; n++) {
    const take = turned(simulate({ x: 0, z: 5 }), n * 0.55);
    take.frames.at(-1)!.forEach((f, i) => {
      expect(valueUp(f.q.clone().multiply(correction(take.up[i]!, 1 + (n % 6), n)))).toBe(1 + (n % 6));
      expect(Math.hypot(f.p.x, f.p.z)).toBeLessThan(2.05);
    });
  }
});
