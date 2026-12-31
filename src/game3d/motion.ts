/** Alat gerak halus yang tidak bergantung pada laju frame. */
import * as THREE from 'three';
import { instanced, toonColor } from './toon';

/** Pegas teredam kritis: mulai dan berhenti pelan, dan tetap mulus walau tujuannya berubah di tengah jalan. */
export class Glide {
  private v = 0;
  constructor(public x = 0) {}
  to(goal: number, time: number, dt: number): number {
    if (dt === Infinity) { this.v = 0; return (this.x = goal); }
    if (dt <= 0) return this.x;
    const w = 2 / time; const k = w * dt; const e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
    const change = this.x - goal; const temp = (this.v + w * change) * dt;
    this.v = (this.v - w * temp) * e;
    return (this.x = goal + (change + temp) * e);
  }
}
export class Glide3 {
  private readonly a = [new Glide(), new Glide(), new Glide()] as const;
  readonly at = new THREE.Vector3();
  to(g: THREE.Vector3, time: number, dt: number): THREE.Vector3 { return this.at.set(this.a[0].to(g.x, time, dt), this.a[1].to(g.y, time, dt), this.a[2].to(g.z, time, dt)); }
}

/** Laju rata dengan awal dan akhir yang dihaluskan; `a` = bagian waktu untuk mempercepat dan melambat. */
export const cruise = (a: number) => (t: number): number => {
  const v = 1 / (1 - a);
  if (t < a) return (v * t * t) / (2 * a);
  if (t > 1 - a) return 1 - (v * (1 - t) * (1 - t)) / (2 * a);
  return v * (t - a / 2);
};

const MAX = 48;
interface Puff { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; size: number }
/** Gumpalan debu kartun. */
export class Puffs {
  readonly mesh: THREE.InstancedMesh;
  private readonly list: Puff[] = [];
  private readonly m = new THREE.Matrix4();
  constructor() {
    const g = toonColor(new THREE.IcosahedronGeometry(1, 2), '#fff8e6', 0.25);
    this.mesh = instanced(g, Array.from({ length: MAX }, () => new THREE.Matrix4().makeScale(0, 0, 0)), 0).children[0] as THREE.InstancedMesh;
    this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** Cincin debu di tanah. */
  ring(at: THREE.Vector3, n = 8, radius = 0.35, size = 0.17): void {
    for (let i = 0; i < n; i++) {
      const a = ((i + Math.random() * 0.6) / n) * Math.PI * 2; const c = Math.cos(a); const s = Math.sin(a); const v = 1.3 + Math.random() * 1.1;
      this.list.push({ p: new THREE.Vector3(at.x + c * radius, at.y + 0.06, at.z + s * radius), v: new THREE.Vector3(c * v, 0.7 + Math.random() * 0.6, s * v), age: 0, life: 0.45 + Math.random() * 0.25, size: size * (0.7 + Math.random() * 0.6) });
    }
    while (this.list.length > MAX) this.list.shift();
  }
  update(dt: number): void {
    if (!this.list.length && !this.mesh.visible) return;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i]!; q.age += dt;
      if (q.age >= q.life) { this.list.splice(i, 1); continue; }
      q.p.addScaledVector(q.v, dt); q.v.multiplyScalar(Math.exp(-dt * 4.5));
    }
    for (let i = 0; i < MAX; i++) {
      const q = this.list[i]; const t = q ? q.age / q.life : 1;
      // Mengembang cepat, lalu menyusut sampai hilang.
      const s = q ? q.size * Math.min(1, t * 6) * (1 - t * t) : 0;
      this.m.makeScale(s, s, s); if (q) this.m.setPosition(q.p); this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = this.list.length > 0;
  }
}
