/** Mengenali HP yang dikocok dari sensor geraknya. Murni: sampel masuk, kejadian keluar. */
import type { Fling } from '../net/room';

/** Hentakan (m/s², tanpa gravitasi) yang dihitung kocokan. Mengangkat atau memiringkan HP jauh di bawah ini. */
const HIT = 13;
/** Hentakan harus sebanyak ini dalam WINDOW supaya satu benturan tidak melempar dadu. */
const HITS = 3;
const WINDOW = 900;
/** Dua sampel dari hentakan yang sama tidak dihitung dua kali. */
const GAP = 70;
/** Diam selama ini berarti dadunya dilepas. */
const STILL = 380;

export class Shaker {
  private hits: number[] = [];
  private last = 0;
  private peak = 0;
  shaking = false;
  /** `force` adalah besar percepatan tanpa gravitasi, `t` dalam milidetik. */
  feed(force: number, t: number): 'start' | 'stop' | null {
    if (force > HIT) {
      this.peak = Math.max(this.peak, force);
      if (t - this.last > GAP) { this.hits = [...this.hits.filter((x) => t - x < WINDOW), t]; this.last = t; }
      if (!this.shaking && this.hits.length >= HITS) { this.shaking = true; return 'start'; }
    }
    return this.shaking && t - this.last > STILL ? 'stop' : null;
  }
  /** Mulai dari awal; kembalikan ayunan sekuat kocokan tadi. */
  reset(): Fling { const k = Math.min(9, 2.5 + (this.peak - HIT) / 4); this.hits = []; this.peak = 0; this.shaking = false; return { x: k * 0.35, z: -k }; }
}
