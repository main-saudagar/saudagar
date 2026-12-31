/** Dadu: fisika disimulasikan lebih dulu, orientasi awal diputar agar sisi atas cocok, lalu rekamannya diputar. */
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import gsap from 'gsap';
import * as THREE from 'three';
import { Kit } from './kit';
import { SUN } from './city';
import { stylize } from './toon';

type Rapier = typeof RAPIER_NS;
let R: Rapier | null = null;
export async function loadPhysics(): Promise<void> {
  const mod = (await import('@dimforge/rapier3d-compat')).default;
  await mod.init();
  R = mod;
}

const SIZE = 0.62;
const RADIUS = 2.05;
const STEP = 1 / 90;
const FACES: [THREE.Vector3, number][] = [
  [new THREE.Vector3(0, 1, 0), 1], [new THREE.Vector3(0, -1, 0), 6], [new THREE.Vector3(0, 0, 1), 2],
  [new THREE.Vector3(0, 0, -1), 5], [new THREE.Vector3(1, 0, 0), 3], [new THREE.Vector3(-1, 0, 0), 4],
];
/** 24 putaran yang memetakan kubus ke dirinya sendiri. */
const CUBE: THREE.Quaternion[] = [];
for (const [up] of FACES) for (let i = 0; i < 4; i++) {
  CUBE.push(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i * Math.PI) / 2)));
}

interface Frame { p: THREE.Vector3; q: THREE.Quaternion }
interface Take { frames: [Frame, Frame][]; up: [THREE.Vector3, THREE.Vector3]; hits: number[] }

export interface Swing { x: number; z: number }
export function simulate(swing: Swing, rand: () => number = Math.random): Take {
  const g = simulating(swing, rand);
  for (;;) { const n = g.next(); if (n.done) return n.value; }
}
/** Simulasi yang bisa dicicil: berhenti sejenak setiap beberapa langkah. */
function* simulating(swing: Swing, rand: () => number = Math.random): Generator<void, Take> {
  if (!R) throw new Error('Fisika belum dimuat');
  for (let attempt = 0; attempt < 30; attempt++) {
    const world = new R.World({ x: 0, y: -30, z: 0 });
    world.timestep = STEP;
    world.createCollider(R.ColliderDesc.cuboid(4, 0.5, 4).setTranslation(0, -0.5, 0).setRestitution(0.35).setFriction(0.7));
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      world.createCollider(R.ColliderDesc.cuboid(0.4, 4, 0.1).setTranslation(Math.sin(a) * (RADIUS + 0.05), 4, Math.cos(a) * (RADIUS + 0.05)).setRotation(q).setRestitution(0.5).setFriction(0.2));
    }
    const power = Math.min(9, Math.hypot(swing.x, swing.z)) || 1;
    const dir = Math.atan2(swing.x, swing.z);
    const bodies = [0, 1].map((i) => {
      const q = new THREE.Quaternion(rand() - 0.5, rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
      const side = (i ? 1 : -1) * 0.42;
      const b = world.createRigidBody(R!.RigidBodyDesc.dynamic()
        .setTranslation(-Math.sin(dir) * 0.95 + Math.cos(dir) * side, 1.7 + i * 0.25, -Math.cos(dir) * 0.95 - Math.sin(dir) * side)
        .setRotation(q).setLinvel(Math.sin(dir) * power + rand() - 0.5, -2, Math.cos(dir) * power + rand() - 0.5)
        .setAngvel({ x: (rand() - 0.5) * 26, y: (rand() - 0.5) * 14, z: (rand() - 0.5) * 26 }).setAngularDamping(0.35).setLinearDamping(0.15));
      const h = SIZE / 2 - 0.05;
      world.createCollider(R!.ColliderDesc.roundCuboid(h, h, h, 0.05).setRestitution(0.42).setFriction(0.55), b);
      return b;
    }) as [RAPIER_NS.RigidBody, RAPIER_NS.RigidBody];
    const frames: Take['frames'] = [];
    const hits: number[] = [];
    let still = 0;
    let vy = [0, 0];
    for (let n = 0; n < 360 && still < 8; n++) {
      if (n % 6 === 0) yield;
      world.step();
      frames.push(bodies.map((b) => { const t = b.translation(); const r = b.rotation(); return { p: new THREE.Vector3(t.x, t.y, t.z), q: new THREE.Quaternion(r.x, r.y, r.z, r.w) }; }) as [Frame, Frame]);
      const now = bodies.map((b) => b.linvel().y);
      if (now.some((v, i) => v - vy[i]! > 1.6)) hits.push(n);
      vy = now;
      const calm = bodies.every((b) => { const v = b.linvel(); const w = b.angvel(); return Math.hypot(v.x, v.y, v.z) < 0.06 && Math.hypot(w.x, w.y, w.z) < 0.12; });
      still = calm ? still + 1 : 0;
    }
    world.free();
    const last = frames.at(-1)!;
    const up = last.map((f) => new THREE.Vector3(0, 1, 0).applyQuaternion(f.q.clone().invert())) as [THREE.Vector3, THREE.Vector3];
    const flat = up.every((u) => Math.max(Math.abs(u.x), Math.abs(u.y), Math.abs(u.z)) > 0.998);
    if (still >= 8 && flat && last.every((f) => f.p.y < SIZE * 0.6)) return { frames, up, hits };
  }
  throw new Error('Dadu tidak pernah berhenti rata');
}
/** Putaran mesh agar `value` menghadap arah lokal `up`. */
export function correction(up: THREE.Vector3, value: number, pick = 0): THREE.Quaternion {
  const face = FACES.find(([, v]) => v === value)![0];
  const ok = CUBE.filter((q) => face.clone().applyQuaternion(q).dot(up) > 0.9);
  return ok[pick % ok.length]!;
}
export function valueUp(q: THREE.Quaternion): number {
  return FACES.reduce((best, [f, v]) => { const d = f.clone().applyQuaternion(q).y; return d > best.d ? { d, v } : best; }, { d: -2, v: 0 }).v;
}

function dieMesh(): THREE.Object3D {
  const k = new Kit().box(SIZE, SIZE, SIZE, '#fff7e2', {}, 0.09);
  const spots: Record<number, [number, number][]> = {
    1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]],
    5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]],
  };
  for (const [n, v] of FACES) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    const e = new THREE.Euler().setFromQuaternion(q);
    for (const [a, b] of spots[v]!) {
      const p = new THREE.Vector3(a * 0.155, SIZE / 2 - 0.004, b * 0.155).applyQuaternion(q);
      const r = v === 1 ? 0.115 : 0.062;
      k.cyl(r, r, 0.016, v === 1 ? '#e0304a' : '#2a1840', { p: [p.x, p.y, p.z], r: [e.x, e.y, e.z] }, 16);
    }
  }
  return stylize(k.mesh('dadu'), 0.02, false);
}

/** Kekuatan lemparan yang rekamannya disiapkan lebih dulu. */
const POWERS = [2.5, 5, 8];
/** Laju putar rekaman terhadap waktu simulasi. */
const PACE = 0.92;
const UP = new THREE.Vector3(0, 1, 0);
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** Bayangan bulat berpinggir lembut. Peta bayangan terlalu jarang dihitung untuk benda secepat dadu. */
function softShadow(size: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#0d2438'); g.addColorStop(0.55, '#0d2438cc'); g.addColorStop(1, '#0d243800');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}

/** Lapisan khusus nampan, supaya bisa digambar terpisah dari papan. */
export const TRAY_LAYER = 1;

export class DiceTray {
  /** Nampan, dadu, dan bayangan nampan di papan. */
  readonly root = new THREE.Group();
  readonly group = new THREE.Group();
  private readonly dice = [new THREE.Group(), new THREE.Group()] as const;
  private readonly shades = [softShadow(SIZE * 1.9), softShadow(SIZE * 1.9)] as const;
  private readonly ground = softShadow((RADIUS + 0.32) * 2.5);
  private readonly home = { p: new THREE.Vector3(3.75, 0.3, 2.75), s: 0.5 };
  private readonly near = { k: 0 };
  private camera: THREE.PerspectiveCamera | null = null;
  private opening: Promise<void> | null = null;
  private shaking = false;
  private throwing = false;
  /** 0..1: kocokan mulai pelan, tidak langsung kencang. */
  private grip = 0;
  private clock = 0;
  private readonly ready: (Take | null)[] = POWERS.map(() => null);
  private job: { i: number; run: Generator<void, Take> } | null = null;
  readonly hand = new THREE.Vector3();
  onHit: () => void = () => {};

  constructor() {
    const k = new Kit();
    k.cyl(RADIUS + 0.32, RADIUS + 0.2, 0.2, '#f5be3b', { p: [0, -0.12, 0] }, 56);
    k.torus(RADIUS + 0.16, 0.16, '#f5be3b', { p: [0, 0.06, 0], r: [Math.PI / 2, 0, 0] }, Math.PI * 2, 0, 72);
    k.cyl(RADIUS + 0.04, RADIUS + 0.04, 0.05, '#0f5f8a', { p: [0, -0.028, 0] }, 56);
    k.torus(RADIUS * 0.8, 0.02, '#f5be3b', { p: [0, 0.0, 0], r: [Math.PI / 2, 0, 0] }, Math.PI * 2, 0.4, 72);
    k.torus(RADIUS * 0.74, 0.012, '#f5be3b', { p: [0, 0.0, 0], r: [Math.PI / 2, 0, 0] }, Math.PI * 2, 0.4, 72);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.slab([[-0.09, 0], [0.09, 0], [0, i % 2 ? 0.5 : 0.85]], 0.01, '#2d86b3', { p: [Math.sin(a) * 0.32, 0.0, Math.cos(a) * 0.32], r: [-Math.PI / 2, 0, a + Math.PI] }, 0); }
    this.group.add(stylize(k.mesh('nampan'), 0.035, false));
    this.dice.forEach((d, i) => { d.add(dieMesh()); this.group.add(d, this.shades[i]!); d.position.set(i ? 0.5 : -0.45, SIZE / 2, i ? 0.25 : -0.15); d.rotation.y = i ? 0.5 : -0.3; });
    this.root.add(this.group, this.ground);
    this.root.traverse((o) => { o.layers.set(TRAY_LAYER); });
    this.place(); this.shade();
  }
  /** Nampan sedang terangkat dari papan. */
  get active(): boolean { return this.camera !== null; }
  /** Sedang naik atau dipakai melempar; false sejak nampan mulai turun. */
  get lifted(): boolean { return this.camera !== null && this.opening !== null; }
  /** Angkat nampan ke tengah layar. Letaknya dihitung tiap frame supaya tetap di tengah saat kamera bergerak. */
  open(camera: THREE.PerspectiveCamera): Promise<void> {
    if (this.opening) return this.opening;
    this.camera = camera;
    gsap.killTweensOf(this.near);
    return (this.opening = new Promise((r) => { gsap.to(this.near, { k: 1, duration: 0.5, ease: 'power2.inOut', onComplete: r, onInterrupt: r }); }));
  }
  close(): void {
    this.shaking = false; this.opening = null;
    gsap.killTweensOf(this.near);
    gsap.to(this.near, { k: 0, duration: 0.55, ease: 'power2.inOut', onComplete: () => { this.camera = null; this.place(); } });
  }
  private place(): void {
    const { group, home, camera, ground, near: { k } } = this;
    ground.position.set(home.p.x + 0.12, 0.03, home.p.z - 0.14); ground.scale.setScalar(home.s); ground.material.opacity = 0.42 * (1 - smooth(k * 2.5)); ground.visible = k < 0.4;
    if (!camera) { group.position.copy(home.p); group.scale.setScalar(home.s); group.rotation.set(0, 0, 0); return; }
    // Yang diratakan adalah letak dan ukuran di layar. Bila diratakan di ruang 3D, nampan meledak besar di akhir.
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 2;
    const from = home.p.clone().applyMatrix4(camera.matrixWorldInverse); const far = Math.max(8, -from.z); const dist = 7;
    const size = (tan * 0.6 * Math.min(1, camera.aspect * 1.25)) / (RADIUS * 2 + 0.6);
    const depth = far * (dist / far) ** k;
    const x = (from.x / far) * (1 - k); const y = THREE.MathUtils.lerp(from.y / far, tan * 0.04, k);
    group.position.set(x * depth, y * depth, -depth).applyMatrix4(camera.matrixWorld);
    group.scale.setScalar(THREE.MathUtils.lerp(home.s / far, size, k) * depth);
    // Condong ke kamera supaya angka terbaca.
    group.rotation.x = (Math.PI / 2 - Math.asin(-camera.getWorldDirection(new THREE.Vector3()).y)) * 0.55 * k;
  }
  /** Bayangan dadu di alas nampan: makin tinggi makin jauh, lebar, dan pudar. */
  private shade(): void {
    this.dice.forEach((d, i) => {
      const m = this.shades[i]!; const h = Math.max(0, d.position.y - SIZE / 2); const x = d.position.x - (SUN.x / SUN.y) * h * 0.5; const z = d.position.z - (SUN.z / SUN.y) * h * 0.5;
      // Tetap di dalam bibir nampan.
      const f = Math.min(1, (RADIUS - 0.3) / Math.max(0.01, Math.hypot(x, z)));
      m.position.set(x * f, 0.022, z * f); m.scale.setScalar(1 + h * 0.22); m.material.opacity = 0.62 / (1 + h * 0.9);
    });
  }
  shake(on: boolean): void { if (on && !this.shaking) this.grip = 0; this.shaking = on; }
  get held(): boolean { return this.shaking; }
  /** Cicil rekaman lemparan berikutnya, paling lama `ms` per frame, supaya gambar tidak membeku saat dadu dilempar. */
  prepare(ms = 2): void {
    if (!R || this.throwing) return;
    const until = performance.now() + ms;
    while (performance.now() < until) {
      if (!this.job) { const i = this.ready.indexOf(null); if (i < 0) return; this.job = { i, run: simulating({ x: 0, z: POWERS[i]! }) }; }
      const n = this.job.run.next();
      if (n.done) { this.ready[this.job.i] = n.value; this.job = null; }
    }
  }
  /** Rekaman dengan kekuatan terdekat, diputar ke arah ayunan. Nampannya bundar, jadi hasilnya tetap di dalam. */
  private take(swing: Swing): Take {
    const power = Math.hypot(swing.x, swing.z);
    const best = POWERS.map((_, i) => i).sort((a, b) => Math.abs(POWERS[a]! - power) - Math.abs(POWERS[b]! - power));
    const i = best.find((j) => this.ready[j]);
    if (i === undefined) return simulate(swing);
    const t = this.ready[i]!; this.ready[i] = null;
    return turned(t, Math.atan2(swing.x, swing.z));
  }
  update(dt: number): void {
    if (this.camera) this.place();
    if (this.shaking) {
      this.clock += dt; this.grip = Math.min(1, this.grip + dt / 0.25);
      const t = this.clock; const g = smooth(this.grip); const pull = 1 - Math.exp(-dt * (6 + 20 * g));
      this.dice.forEach((d, i) => {
        const s = i ? 1 : -1;
        d.position.lerp(new THREE.Vector3(this.hand.x + s * 0.44 + Math.sin(t * 25 + i) * 0.12 * g, 1.5 + Math.sin(t * 22 + i * 2) * 0.2 * g, this.hand.z + Math.cos(t * 23 + i) * 0.12 * g), pull);
        d.rotation.x += dt * g * (13 + i * 3); d.rotation.z += dt * g * (11 - i * 4);
      });
    }
    if (this.camera) this.shade();
  }
  /** Putar rekaman lemparan; selesai saat kedua dadu diam. */
  async throw(values: [number, number], swing: Swing): Promise<void> {
    this.throwing = true;
    const take = this.take(swing);
    this.shaking = false;
    const first = take.frames[0]!;
    // Selisih antara dadu di tangan dan awal rekaman dihabiskan pelan sebelum benturan pertama, jadi tidak ada lompatan.
    const held = this.dice.map((d, i) => {
      const fixes = [0, 1, 2, 3].map((n) => correction(take.up[i]!, values[i]!, n));
      const off = fixes.map((fix) => ({ fix, q: first[i]!.q.clone().multiply(fix).invert().multiply(d.quaternion) }));
      const best = off.reduce((a, b) => (Math.abs(b.q.w) > Math.abs(a.q.w) ? b : a));
      return { fix: best.fix, q: best.q, p: d.position.clone().sub(first[i]!.p) };
    });
    // Berhenti begitu gerak yang terlihat sudah habis.
    const end = take.frames.at(-1)!;
    let stop = take.frames.length - 1;
    while (stop > 10 && take.frames[stop - 1]!.every((f, i) => f.p.distanceTo(end[i]!.p) < 0.004 && f.q.angleTo(end[i]!.q) < 0.01)) stop--;
    const blend = Math.max(6, take.hits[0] ?? 18);
    const u = { n: 0 }; const none = new THREE.Quaternion(); const q = new THREE.Quaternion();
    let hit = 0;
    await new Promise<void>((done) => {
      gsap.to(u, {
        n: stop, duration: stop * STEP * PACE, ease: 'none', onComplete: done,
        onUpdate: () => {
          const a = Math.floor(u.n); const b = Math.min(stop, a + 1); const m = u.n - a; const left = 1 - smooth(u.n / blend);
          this.dice.forEach((d, i) => {
            const [x, y] = [take.frames[a]![i]!, take.frames[b]![i]!]; const h = held[i]!;
            d.position.lerpVectors(x.p, y.p, m).addScaledVector(h.p, left);
            d.quaternion.slerpQuaternions(x.q, y.q, m).multiply(h.fix).multiply(q.slerpQuaternions(none, h.q, left));
          });
          while (hit < take.hits.length && take.hits[hit]! <= u.n) { hit++; this.onHit(); }
        },
      });
    });
    this.throwing = false;
  }
}
/** Rekaman yang sama, diputar `a` radian terhadap sumbu tegak. Sisi atas tidak berubah. */
export function turned(t: Take, a: number): Take {
  const y = new THREE.Quaternion().setFromAxisAngle(UP, a);
  const f = (x: Frame): Frame => ({ p: x.p.clone().applyQuaternion(y), q: y.clone().multiply(x.q) });
  return { ...t, frames: t.frames.map(([m, n]) => [f(m), f(n)]) };
}
