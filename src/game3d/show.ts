/** Panggung lobi (senja) dan layar pemenang (malam). */
import * as THREE from 'three';
import { Actor } from './actor';
import { geometry, model } from './assets';
import { Kit } from './kit';
import { instanced, stylize } from './toon';

export function skyTexture(night: boolean): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 640);
  const stops = night ? ['#071a33', '#0e3357', '#1b5a85', '#3a89a8'] : ['#1d8fd1', '#4fb7e6', '#a5def0', '#fff0c9'];
  stops.forEach((s, i) => g.addColorStop([0, 0.36, 0.66, 0.9][i]!, s));
  c.fillStyle = g; c.fillRect(0, 0, 1024, 640);
  const layer = (base: number, amp: number, color: string, pts: number[]) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, 640); pts.forEach((p, i) => c.lineTo((i / (pts.length - 1)) * 1024, base - p * amp)); c.lineTo(1024, 640); c.fill(); };
  if (night) { for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,230,${0.3 + (i % 7) / 10})`; c.beginPath(); c.arc((i * 397) % 1024, (i * 181) % 400, 0.7 + (i % 3) * 0.5, 0, 7); c.fill(); } } else {
    c.fillStyle = '#ffffffcc'; for (const [x, y, w] of [[180, 130, 150], [760, 90, 190], [520, 220, 130], [930, 250, 120], [60, 260, 110]] as const) { c.beginPath(); c.ellipse(x, y, w, 15, 0, 0, 7); c.ellipse(x + 30, y - 13, w * 0.55, 17, 0, 0, 7); c.fill(); }
  }
  // Gunung berapi berlapis dan siluet kota.
  layer(470, 250, night ? '#0f3a5e' : '#7cc4dc', [0, 0.1, 0.35, 0.85, 1, 0.97, 0.6, 0.25, 0.08, 0, 0.05, 0.1, 0.3, 0.55, 0.74, 0.7, 0.4, 0.16, 0]);
  c.fillStyle = night ? '#0a2a47' : '#5aa9cb';
  for (let i = 0; i < 46; i++) { const h = 40 + ((i * 53) % 90); c.fillRect(i * 23, 520 - h, 20, h + 130); }
  c.fillStyle = night ? '#ffd676' : '#d9f3fb';
  for (let i = 0; i < 230; i++) { const col = (i * 7) % 46; const h = 40 + ((col * 53) % 90); c.fillRect(col * 23 + 4 + (i % 2) * 7, 526 - h + ((i * 13) % (h + 40)), 4, 5); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Show {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1.5, 0.1, 200);
  readonly actors: Actor[] = [];
  private readonly podium: THREE.Object3D;
  private readonly bulbs: THREE.Object3D;
  private readonly lanterns: THREE.InstancedMesh;
  private readonly backdrop: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly skies = { dusk: skyTexture(false), night: skyTexture(true) };
  private readonly sun = new THREE.DirectionalLight('#ffe2bd', 2.5);
  private readonly fill = new THREE.HemisphereLight('#ffb98f', '#6a3f8f', 1.7);
  private night = false;
  /** Layar pembuka: panggung dinaikkan supaya kartu pilihan muat di bawahnya. */
  private raised = false;
  private clock = 0;
  private nextWave = 1.5;
  private readonly cars: THREE.Object3D[] = [];

  constructor() {
    const { scene } = this;
    this.sun.position.set(-4, 6.5, 14); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -5, far: 40 });
    scene.add(this.sun, this.fill);
    // Lebih tinggi dari gambarnya: warna tepi atas diteruskan untuk layar tegak.
    const tall = new THREE.PlaneGeometry(60, 60); const uv = tall.attributes.uv!; for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) * 60) / 34);
    this.backdrop = new THREE.Mesh(tall, new THREE.MeshBasicMaterial({ map: this.skies.dusk }));
    this.backdrop.position.set(0, 22.6, -30); scene.add(this.backdrop);

    const k = new Kit();
    k.box(120, 0.4, 160, '#7fc98a', { p: [0, -1.5, 48] }, 0.05);
    k.box(60, 0.1, 3.4, '#6f8296', { p: [0, -1.28, 3.6] }, 0.02);
    for (let i = -9; i <= 9; i++) k.box(1.2, 0.02, 0.12, '#ffffff', { p: [i * 2.6, -1.22, 3.6] }, 0.01, 0.4);
    k.box(18.4, 0.75, 4.4, '#a3203c', { p: [0, -0.85, 0] }, 0.35); k.box(18.7, 0.16, 4.7, '#f5be3b', { p: [0, -0.46, 0] }, 0.08); k.box(17.9, 0.16, 3.9, '#12507a', { p: [0, -0.38, 0] }, 0.07);
    k.box(18.7, 0.14, 4.7, '#f5be3b', { p: [0, -1.24, 0] }, 0.07);
    scene.add(stylize(k.mesh('panggung')));
    const b = new Kit(); for (let i = 0; i < 27; i++) b.ball(0.085, '#ffe9a3', { p: [-8.6 + i * 0.66, -0.86, 2.24] }, 1, 10);
    this.bulbs = stylize(b.mesh('lampu'), 0); scene.add(this.bulbs);

    const m = (x: number, z: number, s: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, -1.3, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    const set: Record<string, THREE.Matrix4[]> = { tower_a: [], tower_b: [], tower_c: [], tree: [], palm: [], lamp: [] };
    for (let i = 0; i < 16; i++) { set[['tower_a', 'tower_b', 'tower_c'][i % 3]!]!.push(m(-18 + i * 2.45, -11 - (i % 2) * 2, 1.1 + ((i * 7) % 5) * 0.1)); set.tree!.push(m(-16 + i * 2.15, -5.2 - (i % 3) * 0.5, 1.1)); }
    for (const x of [-12, -10.4, 10.4, 12]) { set.palm!.push(m(x, -1.2, 1.9)); set.lamp!.push(m(x * 0.95, 1.4, 1.5)); }
    for (const [id, list] of Object.entries(set)) scene.add(instanced(geometry(id), list, 0.035));
    ['afrika', 'amsel', 'eropa', 'asean', 'asiabarat', 'amut', 'oseania', 'astim'].forEach((id, i) => {
      const o = model(`landmark_${id}`, 0.04); o.position.set(-10 + i * 2.85, -1.3, -6.6 - (i % 2) * 0.8); o.scale.setScalar(id === 'eropa' || id === 'asean' ? 2.7 : 2.2); scene.add(o);
    });

    for (const [i, c] of ['#f5be3b', '#e0304a'].entries()) { const o = instanced(geometry('car'), [new THREE.Matrix4()], 0.03, [new THREE.Color(c)]); o.position.set(0, -1.22, i ? 4.5 : 2.95); o.rotation.y = i ? Math.PI : 0; o.scale.setScalar(1.15); this.cars.push(o); scene.add(o); }

    const p = new Kit(); p.cyl(1.5, 1.6, 1.0, '#a3203c', { p: [0, 0.2, 0] }, 40); p.torus(1.53, 0.09, '#f5be3b', { p: [0, 0.7, 0], r: [Math.PI / 2, 0, 0] }); p.torus(1.62, 0.09, '#f5be3b', { p: [0, -0.28, 0], r: [Math.PI / 2, 0, 0] });
    const star: [number, number][] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.15 : 0.36; const a = (i / 10) * Math.PI * 2; star.push([Math.sin(a) * r, Math.cos(a) * r]); } p.slab(star, 0.08, '#ffd968', { p: [0, 0.2, 1.58] }, 0.02, 0.3);
    this.podium = stylize(p.mesh('podium')); this.podium.visible = false; scene.add(this.podium);
    const l = new Kit(); l.lathe([[0, 0], [0.2, 0], [0.32, 0.5], [0.24, 0.72], [0, 0.74]], '#ffb347'); const lg = l.build(); const col = lg.attributes.color as THREE.BufferAttribute; for (let i = 0; i < col.count; i++) col.setW(i, 0.1);
    this.lanterns = instanced(lg, Array.from({ length: 46 }, () => new THREE.Matrix4()), 0).children[0] as THREE.InstancedMesh; this.lanterns.frustumCulled = false; this.lanterns.castShadow = false; this.lanterns.visible = false; scene.add(this.lanterns);

    for (let i = 0; i < 8; i++) { const a = new Actor(i, 0.03); this.actors.push(a); scene.add(a.root); }
    this.lobby([0, 1, 2, 3]);
  }
  private light(night: boolean): void {
    this.night = night; this.backdrop.material.map = night ? this.skies.night : this.skies.dusk;
    this.sun.color.set(night ? '#ffd9a8' : '#fff4df'); this.sun.intensity = night ? 2.0 : 2.5; this.fill.color.set(night ? '#8fc4ff' : '#dff4ff'); this.fill.groundColor.set(night ? '#1b4a80' : '#8fbf9a'); this.fill.intensity = night ? 1.35 : 1.7;
    this.lanterns.visible = night;
  }
  private seats: { at: THREE.Vector3; width: number }[] = [];
  /** Hanya kursi terisi yang berdiri di panggung; makin sedikit makin besar. */
  lobby(cast: number[], raised = false): void {
    this.raised = raised; this.resize(this.camera.aspect);
    this.light(false); this.podium.visible = false;
    this.actors.forEach((a) => { a.root.visible = false; });
    const n = cast.length; const gap = Math.min(3.5, 16.8 / n); const size = Math.min(1.75, 0.62 + gap * 0.36);
    this.seats = cast.map((c, i) => {
      const a = this.actors[c]!; const x = (i - (n - 1) / 2) * gap;
      a.root.visible = true; a.root.position.set(x, -0.3, 0.3); a.root.rotation.y = -x * 0.03; a.root.scale.setScalar(size); a.feel('idle');
      return { at: new THREE.Vector3(x, -0.52, 2.35), width: Math.min(gap * 0.84, 2.7) };
    });
  }
  plates(): { at: THREE.Vector3; width: number }[] { return this.seats; }
  winner(ranking: number[]): void {
    this.raised = false; this.resize(this.camera.aspect);
    this.light(true); this.podium.visible = true;
    this.actors.forEach((a) => { a.root.visible = false; });
    ranking.forEach((c, i) => {
      const a = this.actors[c]!; a.root.visible = true; a.root.rotation.y = 0;
      if (i === 0) { a.root.position.set(0, 0.7, 0); a.root.scale.setScalar(1.45); a.feel('win'); return; }
      const side = i % 2 ? -1 : 1; const n = Math.ceil(i / 2); a.root.position.set(side * (1.1 + n * 1.75), -0.3, 0.7 - n * 0.2); a.root.scale.setScalar(1); a.root.rotation.y = -side * 0.35; a.feel(i < 3 ? 'happy' : 'sad');
    });
  }
  resize(aspect: number): void {
    const { camera } = this;
    camera.aspect = aspect;
    // Panggung selebar 18,7 harus selalu muat.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(10.2 / (half * aspect), 17) + 2.2;
    camera.position.set(0, 2.1, dist); camera.lookAt(0, 0.55 + Math.max(0, 1.5 - aspect) * 0.2, 0); 
    // Geser panggung turun mendekati tombol, supaya tidak ada rumput kosong di tengah layar.
    const down = this.raised ? (aspect < 1 ? -0.14 : aspect > 2 ? -0.075 : -0.01) : aspect < 1 ? 0.075 : Math.min(0.1, Math.max(0, (1.7 - aspect) * 0.35)); camera.setViewOffset(1000, 1000, 0, -down * 1000, 1000, 1000); camera.aspect = aspect; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  update(dt: number): void {
    this.clock += dt;
    for (const a of this.actors) if (a.root.visible) a.update(dt);
    // Sesekali satu tokoh melambai, dan mobil lewat di depan panggung.
    if (!this.night && this.clock > this.nextWave) { const on = this.actors.filter((a) => a.root.visible); on[Math.floor(Math.random() * on.length)]?.feel('happy', 1.3); this.nextWave = this.clock + 2.6 + Math.random() * 2; }
    this.cars.forEach((c, i) => { const v = i ? -2.7 : 3.3; c.position.x = ((((this.clock * v + i * 19) % 44) + 44) % 44) - 22; });
    this.bulbs.visible = Math.floor(this.clock * 2.5) % 8 !== 0;
    if (!this.night) return;
    const m = new THREE.Matrix4();
    for (let i = 0; i < 46; i++) { const y = ((i * 1.7 + this.clock * (0.35 + (i % 5) * 0.07)) % 13) - 1; const s = 0.55 + (i % 4) * 0.2; m.makeScale(s, s, s).setPosition(((i * 5.3) % 30) - 15 + Math.sin(this.clock * 0.5 + i) * 0.4, y, -3 - (i % 6) * 1.7); this.lanterns.setMatrixAt(i, m); }
    this.lanterns.instanceMatrix.needsUpdate = true;
  }
}
