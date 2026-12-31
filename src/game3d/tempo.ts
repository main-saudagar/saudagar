/** Satu sumber kecepatan untuk semua animasi. */
import gsap from 'gsap';

export const tempo = {
  speed: 1,
  boost: 1,
  get rate(): number { return this.speed * this.boost; },
  apply(): void { gsap.globalTimeline.timeScale(this.rate); },
  setSpeed(v: number): void { this.speed = v; this.apply(); },
  /** Ketukan mempercepat sampai antrean animasi selesai. */
  hurry(): void { this.boost = 4; this.apply(); },
  calm(): void { if (this.boost !== 1) { this.boost = 1; this.apply(); } },
};
gsap.ticker.lagSmoothing(200, 33);
export const wait = (s: number): Promise<void> => new Promise((r) => { gsap.delayedCall(s, r); });
export const tween = (target: gsap.TweenTarget, vars: gsap.TweenVars): Promise<void> =>
  new Promise((r) => { gsap.to(target, { ...vars, onComplete: r, onInterrupt: r }); });
