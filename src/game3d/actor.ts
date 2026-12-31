/** Tokoh dengan rig bersama. Pose dihitung tiap frame lalu dihaluskan, jadi pergantian suasana selalu mulus. */
import gsap from 'gsap';
import * as THREE from 'three';
import { model } from './assets';
import { Glide, cruise } from './motion';
import { CHARS } from './theme';

export type Mood = 'idle' | 'happy' | 'shock' | 'sad' | 'fall' | 'win' | 'hop' | 'point';
type Eyes = 'open' | 'happy' | 'wide' | 'sad';
type Mouth = 'smile' | 'open' | 'sad';
interface Pose { y: number; lean: number; twist: number; roll: number; hx: number; hy: number; hz: number; al: number; ar: number; af: number; arf: number; ll: number; lr: number; ls: number }
const REST: Pose = { y: 0, lean: 0, twist: 0, roll: 0, hx: 0, hy: 0, hz: 0, al: 0, ar: 0, af: 0, arf: 0, ll: 0, lr: 0, ls: 0 };

export class Actor {
  readonly root = new THREE.Group();
  private readonly body: THREE.Object3D;
  private readonly bone: Record<'hips' | 'torso' | 'head' | 'armL' | 'armR' | 'legL' | 'legR', THREE.Object3D>;
  private readonly pose: Pose = { ...REST };
  private mood: Mood = 'idle';
  private since = 0;
  private hold = Infinity;
  private clock: number;
  private face = '';
  private readonly speed: Pose = { ...REST };
  private readonly heading = new Glide();
  /** Arah hadap; badan berputar halus menuju nilai ini. */
  yaw = 0;
  /** Putaran tambahan untuk gerak khusus. */
  readonly spin = { v: 0 };
  /** Ayunan kaki saat melangkah, -1..1. */
  stride = 0;
  readonly squash = { v: 0 };
  /** Condong ke belakang agar wajah terlihat dari kamera papan yang tinggi. */
  readonly tilt = new THREE.Group();
  readonly turn = new THREE.Group();

  constructor(readonly character: number, outline = 0.032) {
    this.body = model(CHARS[character]!.id, outline);
    this.turn.add(this.body); this.tilt.add(this.turn); this.root.add(this.tilt);
    this.clock = character * 1.37;
    const get = (n: string) => { const o = this.body.getObjectByName(n); if (!o) throw new Error(`Rig ${CHARS[character]!.id} tanpa ${n}`); return o; };
    this.bone = { hips: get('hips'), torso: get('torso'), head: get('head'), armL: get('armL'), armR: get('armR'), legL: get('legL'), legR: get('legR') };
    this.setFace('open', 'smile');
  }
  /** Suasana hati; kembali diam setelah `seconds`. */
  feel(m: Mood, seconds = Infinity): void {
    this.mood = m; this.since = 0; this.hold = seconds;
    const f: Record<Mood, [Eyes, Mouth]> = { idle: ['open', 'smile'], happy: ['happy', 'open'], shock: ['wide', 'open'], sad: ['sad', 'sad'], fall: ['wide', 'sad'], win: ['happy', 'open'], hop: ['open', 'smile'], point: ['open', 'open'] };
    this.setFace(...f[m]);
  }
  private setFace(eyes: Eyes, mouth: Mouth): void {
    const k = eyes + mouth;
    if (k === this.face) return;
    this.face = k;
    this.body.traverse((o) => {
      if (o.name.startsWith('eyes_')) o.visible = o.name === `eyes_${eyes}`;
      else if (o.name.startsWith('mouth_')) o.visible = o.name === `mouth_${mouth}`;
    });
  }
  private target(t: number): Pose {
    const s = this.since;
    const p = { ...REST };
    const wave = (f: number, a: number, ph = 0) => Math.sin(t * f + ph) * a;
    switch (this.mood) {
      case 'idle': case 'point': {
        p.y = wave(2.4, 0.012); p.lean = wave(2.4, 0.012); p.twist = wave(0.9, 0.05); p.hy = wave(0.7, 0.14); p.hz = wave(1.1, 0.035); p.al = -0.06 + wave(2.4, 0.05); p.ar = 0.06 - wave(2.4, 0.05);
        if (this.mood === 'point') { p.arf = -1.45 + wave(7, 0.12); p.ar = 0.25; p.hz = 0.1; }
        break;
      }
      case 'hop': { const w = this.stride; p.al = -1.05 - Math.abs(w) * 0.5; p.ar = 1.05 + Math.abs(w) * 0.5; p.af = w * 0.7; p.arf = -w * 0.7; p.ll = w * 0.85; p.lr = -w * 0.85; p.lean = 0.14; p.twist = w * 0.12; p.hx = -0.08; break; }
      case 'happy': p.y = Math.abs(Math.sin(s * 8)) * 0.2; p.al = -2.3 + wave(16, 0.22); p.ar = 2.3 + wave(16, 0.22); p.hz = wave(8, 0.1); p.ls = 0.12; break;
      case 'win': p.y = Math.abs(Math.sin(s * 5)) * 0.24; p.al = -2.45 + wave(10, 0.25); p.ar = 2.45 + wave(10, 0.25); p.twist = wave(2.5, 0.35); p.hz = wave(5, 0.12); break;
      case 'shock': { const jolt = Math.exp(-s * 5); p.y = jolt * 0.16; p.lean = -0.16; p.hx = -0.12; p.al = -1.25 + wave(30, 0.05); p.ar = 1.25 + wave(30, 0.05); p.hz = wave(26, 0.03); p.ls = 0.16; break; }
      case 'sad': p.lean = 0.2; p.hx = 0.32 + wave(1.8, 0.03); p.hy = wave(1.6, 0.16); p.al = 0.35; p.ar = -0.35; p.af = -0.15; p.arf = -0.15; p.y = -0.01; break;
      case 'fall': { const k = Math.min(1, s * 4); p.y = -0.3 * k + Math.max(0, Math.sin(s * 9)) * 0.12 * Math.exp(-s * 4); p.ll = p.lr = -1.45 * k; p.ls = 0.28 * k; p.lean = -0.14 * k; p.hx = 0.22 * k; p.hz = wave(3, 0.09); p.al = -0.5; p.ar = 0.5; break; }
    }
    return p;
  }
  update(dt: number): void {
    this.clock += dt; this.since += dt;
    if (this.since > this.hold) this.feel('idle');
    const goal = this.target(this.clock);
    // Pegas dengan sedikit pantulan: kepala dan lengan ikut terayun setelah badan berhenti.
    const p = this.pose; const v = this.speed;
    const span = Math.min(dt, 0.25); const n = Math.max(1, Math.ceil(span / 0.012)); const h = span / n;
    for (const key of Object.keys(p) as (keyof Pose)[]) for (let i = 0; i < n; i++) { v[key] += ((goal[key] - p[key]) * 260 - v[key] * 23) * h; p[key] += v[key] * h; }
    this.turn.rotation.y = this.heading.to(this.yaw, 0.13, dt) + this.spin.v;
    const b = this.bone;
    this.body.position.y = p.y;
    const q = this.squash.v;
    this.body.scale.set(1 - q * 0.55, 1 + q, 1 - q * 0.55);
    b.torso.rotation.set(p.lean, p.twist, p.roll);
    b.head.rotation.set(p.hx, p.hy, p.hz);
    b.armL.rotation.set(p.af, 0, p.al); b.armR.rotation.set(p.arf, 0, p.ar);
    b.legL.rotation.set(p.ll, 0, -p.ls); b.legR.rotation.set(p.lr, 0, p.ls);
    // Kedip.
    if (this.face.startsWith('open')) {
      const eyes = b.head.getObjectByName('eyes_open');
      const c = this.clock % 3.4;
      if (eyes) { const close = c < 0.13 ? 0.12 : 1; eyes.scale.y = close; eyes.position.y = 0.52 * (1 - close); }
    }
  }
  /** Lompat ke satu titik. */
  async hop(to: THREE.Vector3, time = 0.2, height = 0.75): Promise<void> {
    const r = this.root;
    const from = r.position.clone();
    const dx = to.x - from.x; const dz = to.z - from.z;
    const heading = Math.abs(dx) + Math.abs(dz) > 0.05 ? Math.atan2(dx, dz) * 0.62 : 0;
    this.feel('hop');
    this.yaw = heading;
    const u = { t: 0 };
    gsap.fromTo(this.squash, { v: 0.16 }, { v: 0, duration: time });
    await new Promise<void>((done) => {
      gsap.to(u, { t: 1, duration: time, ease: 'none', onComplete: done, onUpdate: () => { r.position.lerpVectors(from, to, u.t); r.position.y = from.y + (to.y - from.y) * u.t + Math.sin(u.t * Math.PI) * height; } });
    });
    gsap.fromTo(this.squash, { v: -0.2 }, { v: 0, duration: 0.18, ease: 'back.out(3)' });
  }
  faceCamera(): void { this.yaw = 0; }
  /** Melompat dari petak ke petak dalam satu gerak menyambung; `pts` tidak termasuk titik awal. */
  async travel(pts: THREE.Vector3[], per: number, height: number, onStep: (i: number) => void): Promise<void> {
    const r = this.root; const all = [r.position.clone(), ...pts]; const n = pts.length; let passed = 0;
    const face = (i: number) => { const a = all[i]!; const b = all[i + 1]!; const dx = b.x - a.x; const dz = b.z - a.z; if (Math.abs(dx) + Math.abs(dz) > 0.05) this.yaw = Math.atan2(dx, dz) * 0.62; };
    this.feel('hop'); face(0); gsap.killTweensOf(this.squash);
    // Ancang-ancang: merunduk sebelum lompatan pertama.
    await new Promise<void>((done) => { gsap.to(this.squash, { v: -0.17, duration: 0.08, ease: 'power2.out', onComplete: done }); });
    const u = { s: 0 };
    await new Promise<void>((done) => {
      gsap.to(u, { s: n, duration: per * (n + 0.6), ease: cruise(Math.min(0.5, 0.75 / n)), onComplete: done, onUpdate: () => {
        const i = Math.min(n - 1, Math.floor(u.s)); const f = u.s - i;
        while (passed < Math.min(n, Math.floor(u.s + 1e-6))) { onStep(++passed); }
        face(i);
        // Mendatar sedikit tertahan saat kaki menyentuh petak, dan paling cepat di udara.
        r.position.lerpVectors(all[i]!, all[i + 1]!, f - Math.sin(f * Math.PI * 2) * 0.055);
        r.position.y += 4 * f * (1 - f) * height;
        const near = Math.max(0, 1 - Math.min(f, 1 - f) / 0.2);
        this.squash.v = 0.12 * Math.sin(f * Math.PI) - 0.17 * near * near * (3 - 2 * near) ;
        this.stride = Math.sin(u.s * Math.PI);
      } });
    });
    r.position.copy(all[n]!); this.stride = 0;
    gsap.to(this.squash, { v: 0, duration: 0.55, ease: 'elastic.out(1.1,0.4)' });
  }
}
