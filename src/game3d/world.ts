/** Renderer, kamera, kamera sisipan, koin, dan bidak. Tidak tahu aturan permainan. */
import gsap from 'gsap';
import * as THREE from 'three';
import { TOP, D, W, lotRect, standAt, tileRect } from './layout';
import type { GameState } from '../engine/types';
import { Actor, type Mood } from './actor';
import { geometry, model } from './assets';
import { Board } from './board3d';
import { City, SUN } from './city';
import { DiceTray, TRAY_LAYER } from './dice';
import { landmarkId } from './landmarks';
import { sea } from './map';
import { Glide, Glide3, Puffs } from './motion';
import { Show, skyTexture } from './show';
import { tempo, tween, wait } from './tempo';
import { instanced } from './toon';

const MAX_COINS = 60;
interface Coin { p: THREE.Vector3; v: THREE.Vector3; spin: number; life: number; to: THREE.Vector3 | null; from: THREE.Vector3; delay: number }
export interface InsetRect { x: number; y: number; w: number; h: number }
const PAWN = 0.86;
const LEAN = -0.5;
/** Jarak kamera dekat terhadap jarak yang menampilkan seluruh papan. */
const ZOOM = 0.52;
/** Sudut pandang landmark di kartu, dan lebar kanvasnya dalam rem (sama dengan style.css). */
const MINI_TILT = 0.25;
const MINI_REM = 20;
/** Lonjong searah bayangan matahari. */
const BLOB = new THREE.CircleGeometry(0.46, 28).rotateX(-Math.PI / 2).scale(1, 1, 1.45).rotateY(-0.7).translate(0.16, 0, -0.19);
const BLOB_MAT = new THREE.MeshBasicMaterial({ color: '#0d2438', transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
/** Mode hemat: 1440 piksel sudah setajam gambar iPad 4:3 di TV Full HD. */
const ECO_WIDTH = 1440;
const ECO_FPS = 30;
/** Selama nampan dadu terangkat gerakannya cepat, jadi mode hemat dilonggarkan beberapa detik. */
const DICE_FPS = 60;
/** Jeda sebelum gambar dibekukan, supaya kamera dan bidak selesai bergerak. */
const SETTLE = 2500;
interface Pose { eye: THREE.Vector3; look: THREE.Vector3; x: number; y: number }

const CAGE_BAR = new THREE.BoxGeometry(0.11, 2.75, 0.08);
const CAGE_RAIL = new THREE.BoxGeometry(2.06, 0.2, 0.12);

const RATIO_KEY = 'saudagar.ratio.v1';
/** Kerapatan piksel yang terbukti kuat di perangkat ini, diingat seminggu supaya layar tidak membeku untuk mencarinya lagi. */
function savedRatio(): number { try { const [r, at] = JSON.parse(localStorage.getItem(RATIO_KEY) ?? '[2,0]') as [number, number]; return r >= 1 && Date.now() - at < 6048e5 ? r : 2; } catch { return 2; } }

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1.5, 1, 160);
  readonly tray = new DiceTray();
  readonly portraits: Record<'open' | 'happy' | 'shock' | 'sad', HTMLCanvasElement[]> = { open: [], happy: [], shock: [], sad: [] };
  board!: Board;
  show!: Show;
  readonly pawns = new Map<number, Actor>();
  private city!: City;
  mode: 'show' | 'board' = 'show';
  private readonly coins: Coin[] = [];
  private coinMeshes!: THREE.InstancedMesh[];
  private readonly insetCam = new THREE.PerspectiveCamera(38, 1.15, 0.1, 160);
  private readonly insetTarget = new THREE.WebGLRenderTarget(960, 830, { samples: 4, type: THREE.HalfFloatType });
  /** Foto papan selama nampan dadu terangkat: hanya dadu yang digambar tiap frame, supaya lemparannya mulus. */
  private photo: THREE.FramebufferTexture | null = null;
  private frozen = false;
  private calm = false;
  private readonly photoView = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { map: { value: null } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.0); }',
  }));
  private readonly overlay = new THREE.Scene();
  private readonly overlayCam = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10);
  private readonly frame = new THREE.Group();
  private ringSize = 1;
  private insetOn = false;
  /** Nomor bingkai: penutup milik permainan lama tidak boleh menutup bingkai baru. */
  private insetId = 0;
  private extras: THREE.Object3D[] = [];
  private readonly focusRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  /** Panah di atas bidak yang sedang mendapat giliran. */
  private readonly arrow = new THREE.Group();
  private marked: number | null = null;
  /** Jeruji di depan bidak yang dipenjara, supaya beda dari yang hanya mampir. */
  private readonly cages = new Map<number, THREE.Object3D>();
  private last = performance.now();
  private slow = 0;
  private beat = 0;
  private frames = 0;
  private ratio = Math.min(2, window.devicePixelRatio, savedRatio());
  readonly stats = { ms: 16, drawn: 0 };
  /** Mode hemat untuk layar TV: gambar per detik dibatasi, resolusi secukupnya, dan berhenti menggambar saat tidak ada yang bergerak. */
  private eco = false;
  private brisk = false;
  private rested = Infinity;
  /** Batas atas dan bawah papan di layar, dalam koordinat -1..1. */
  private bands: [number, number] | null = null;
  /** Pose yang menampilkan seluruh papan, pose saat ini, dan bidak yang diikuti. */
  private readonly home: Pose = { eye: new THREE.Vector3(), look: new THREE.Vector3(), x: 0, y: 0 };
  private readonly pose = { eye: new Glide3(), look: new Glide3(), x: new Glide(), y: new Glide() };
  /** Langit hanya terlihat dari kamera sisipan yang rendah. */
  private dome!: THREE.Object3D;
  private readonly puffs = new Puffs();
  /** Bayangan bulat bidak: mengikuti bidak tiap frame, tidak seperti peta bayangan yang dihitung jarang. */
  private readonly blobs = new Map<Actor, THREE.Mesh>();
  private star: { a: Actor; at: THREE.Vector3; size: number } | null = null;
  private mini: { cv: HTMLCanvasElement; px: number; scene: THREE.Scene; cam: THREE.PerspectiveCamera; body: THREE.Object3D; age: number } | null = null;
  private following: number | null = null;
  /** Pemain memilih kamera tetap diam, tanpa mendekat saat bidak berjalan. */
  wide = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Dipanggil tiap frame agar label HTML mengikuti objek 3D. */
  onFrame: () => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.autoClear = false;
    this.focusRing = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.68, 36), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0, depthWrite: false }));
    this.focusRing.rotation.x = -Math.PI / 2;
    const edge = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.78, 4), new THREE.MeshBasicMaterial({ color: '#12243a' })); const core = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.56, 4), new THREE.MeshBasicMaterial({ color: '#ffc93a', depthTest: false })); core.renderOrder = 2;
    for (const m of [edge, core]) m.rotation.x = Math.PI; core.position.y = 0.03; this.arrow.rotation.x = -0.85; this.arrow.add(edge, core); this.arrow.visible = false;
  }

  /** Dipanggil setelah aset dimuat. */
  build(): void {
    const sun = new THREE.DirectionalLight('#fff6e2', 2.3);
    sun.position.copy(SUN); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 17, bottom: -17, near: 1, far: 60 });
    const air = new THREE.HemisphereLight('#e8f7ff', '#8fb59a', 1.75); this.scene.add(sun, air);
    for (const o of [sun, air, this.camera, this.insetCam]) o.layers.enable(TRAY_LAYER);
    this.photoView.frustumCulled = false;
    const sky = skyTexture(false);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 62, 40, 1, true), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide }));
    sky.wrapS = THREE.RepeatWrapping; sky.repeat.x = -4; dome.position.y = 15; dome.visible = false; this.dome = dome; this.scene.add(dome);

    this.show = new Show();
    for (let c = 0; c < 8; c++) {
      for (const [k, mood] of [['open', 'idle'], ['happy', 'happy'], ['shock', 'shock'], ['sad', 'sad']] as const) this.portraits[k].push(this.snapshot(c, mood, 'head', 192));
    }
    this.board = new Board(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    this.city = new City();
    this.scene.add(this.board.group, this.city.group, this.tray.root, this.focusRing, this.arrow, this.puffs.mesh);
    this.coinMeshes = [...instanced(geometry('coin'), Array.from({ length: MAX_COINS }, () => new THREE.Matrix4().makeScale(0, 0, 0)), 0.025).children] as THREE.InstancedMesh[];
    for (const m of this.coinMeshes) { m.frustumCulled = false; this.scene.add(m); }

    const quad = (w: number, h: number, mat: THREE.Material, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.z = z; this.frame.add(m); return m; };
    quad(1.035, 1.04, new THREE.MeshBasicMaterial({ color: '#12243a' }), 0); quad(1.022, 1.026, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 1);
    quad(1, 1, new THREE.MeshBasicMaterial({ map: this.insetTarget.texture }), 2);
    this.frame.visible = false; this.overlay.add(this.frame);
    this.resize();
    // Siapkan shader kamera sisipan sekarang supaya bingkai pertama tidak tersendat.
    this.dome.visible = true; this.insetCam.position.set(0, 6, 14); this.insetCam.lookAt(0, 0, 0); this.renderer.setRenderTarget(this.insetTarget); this.renderer.render(this.scene, this.insetCam); this.renderer.setRenderTarget(null); this.dome.visible = false; this.warm();
    window.addEventListener('resize', () => this.resize());
    this.renderer.setAnimationLoop(() => this.tick());
  }

  /** Potret tokoh dengan latar transparan. */
  snapshot(character: number, mood: Mood, crop: 'head' | 'body', size: number): HTMLCanvasElement {
    const scene = new THREE.Scene();
    const key = new THREE.DirectionalLight('#fff4e0', 2.6); key.position.set(-2, 4, 5);
    scene.add(key, new THREE.HemisphereLight('#ffffff', '#b08ab8', 1.7));
    const a = new Actor(character, crop === 'head' ? 0.05 : 0.055);
    a.root.traverse((o) => { o.castShadow = false; });
    a.feel(mood); a.root.rotation.y = mood === 'idle' ? -0.18 : 0; for (let i = 0; i < 40; i++) a.update(0.02);
    scene.add(a.root);
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    // Kepala yang sedih menunduk; potret dari bawah supaya wajahnya tidak tertutup topi atau rambut.
    if (crop === 'head' && mood === 'sad') { cam.position.set(0, -0.35, 4.4); cam.lookAt(0, 1.52, 0.3); }
    else if (crop === 'head') { cam.position.set(0, 1.65, 4.6); cam.lookAt(0, 1.62, 0); } else { cam.position.set(0, 1.5, 7.1); cam.lookAt(0, 1.27, 0); }
    const r = this.renderer;
    const old = r.getSize(new THREE.Vector2()); const pr = r.getPixelRatio();
    r.setPixelRatio(1); r.setSize(size, size, false); r.setClearColor(0, 0); r.clear(); r.render(scene, cam);
    const cv = document.createElement('canvas'); cv.width = cv.height = size; cv.getContext('2d')!.drawImage(r.domElement, 0, 0);
    r.setPixelRatio(pr); r.setSize(old.x, old.y, false);
    return cv;
  }

  resize(): void {
    const w = window.innerWidth; const h = window.innerHeight; this.frozen = false; this.stir();
    this.renderer.setPixelRatio(this.eco ? Math.min(this.ratio, Math.max(1, ECO_WIDTH / w)) : this.ratio); this.renderer.setSize(w, h, false);
    this.fitBoard(w / h); this.show.resize(w / h);
    Object.assign(this.overlayCam, { right: w, top: h }); this.overlayCam.updateProjectionMatrix();
  }
  /** Nyalakan mode hemat dengan ruang papan `bands`; null kembali ke mode biasa. */
  save(bands: [number, number] | null): void {
    const on = bands !== null; if (on === this.eco && String(bands) === String(this.bands)) return;
    this.eco = on; this.brisk = false; this.bands = bands; this.rested = Infinity; gsap.ticker.fps(on ? ECO_FPS : 240); this.resize(); if (this.board) this.warm();
  }
  /** Menunggu orang: gambar dibekukan setelah gerak terakhir selesai. Tidak berpengaruh di luar mode hemat. */
  rest(on: boolean): void { this.rested = on ? performance.now() + SETTLE : Infinity; }
  private stir(): void { if (this.rested !== Infinity) this.rested = performance.now() + SETTLE; }
  /** Benar bila gambar terakhir masih berlaku dan tidak perlu digambar ulang. */
  private get idle(): boolean { return performance.now() > this.rested && !this.tray.active && !this.insetOn && !this.coins.length && !this.puffs.mesh.visible; }
  /** Cari jarak terdekat yang tetap menampilkan seluruh papan di bawah HUD. */
  private fitBoard(aspect: number): void {
    const c = this.camera; c.aspect = aspect;
    // HP (batasnya sama dengan di screens.css): mendatar, HUD ada di samping papan; tegak, papan dilihat lebih dari atas dan ditaruh di tengah.
    const phone = !this.bands && Math.min(window.innerWidth, window.innerHeight) <= 500; const upright = phone && aspect < 1;
    const pitch = THREE.MathUtils.degToRad(upright ? 74 : aspect > 1.6 ? 49 : aspect > 1 ? 52 : 60);
    c.clearViewOffset();
    const pts: THREE.Vector3[] = [];
    for (const x of [-1, 1]) { pts.push(new THREE.Vector3(x * (W / 2 + 0.35), 0, D / 2 + 0.45), new THREE.Vector3(x * (W / 2 + 0.35), 0.4, -D / 2 - 1.6), new THREE.Vector3(x * (W / 2 + 2.1), 0, D / 2 - 3.4)); }
    const [bottom, top] = this.bands ?? (upright ? [-0.62, 0.56] : [-0.965, phone ? 0.95 : aspect < 1 ? 0.6 : 0.74]); const reach = upright ? 25 : 9;
    let best = 90; let look = 0;
    for (let dist = 24; dist < 90; dist += 0.25) {
      const fits: number[] = [];
      for (let z = -reach; z <= reach; z += 0.1) {
        c.position.set(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist + z); c.lookAt(0, 0, z); c.updateMatrixWorld(); c.updateProjectionMatrix();
        if (pts.every((p) => { const q = p.clone().project(c); return Math.abs(q.x) < 0.985 && q.y > bottom && q.y < top; })) fits.push(z);
      }
      if (fits.length) { best = dist; look = fits[fits.length >> 1]!; break; }
    }
    this.home.eye.set(0, Math.sin(pitch) * best, Math.cos(pitch) * best + look); this.home.look.set(0, 0, look);
    c.position.copy(this.home.eye); c.lookAt(this.home.look); c.updateMatrixWorld(); c.updateProjectionMatrix();
    this.moveCamera(Infinity);
  }
  /** Dekati bidak `id` selama ia berjalan; null kembali ke seluruh papan. */
  follow(id: number | null): void { this.following = id; }
  get close(): boolean { return this.following !== null && !this.wide; }
  /** Dekati pose tujuan dengan halus; `dt` tak hingga langsung sampai. */
  private moveCamera(dt: number): void {
    const a = this.close ? this.pawns.get(this.following!) : undefined;
    const goal: Pose = { eye: this.home.eye.clone(), look: this.home.look.clone(), x: 0, y: 0 };
    if (a) {
      const reach = this.home.eye.distanceTo(this.home.look) * ZOOM;
      // Pandangan sedikit condong ke tengah papan supaya petak di depan pemain ikut terlihat.
      goal.look.set(a.root.position.x * 0.9, TOP + 0.7, a.root.position.z * 0.82);
      goal.eye.copy(goal.look).add(new THREE.Vector3(0, Math.sin(0.82), Math.cos(0.82)).multiplyScalar(reach));
      goal.y = -0.04;
    }
    const p = this.pose; const time = a ? 0.34 : 0.42;
    const eye = p.eye.to(goal.eye, time, dt); const look = p.look.to(goal.look, time, dt); const x = p.x.to(goal.x, time, dt); const y = p.y.to(goal.y, time, dt);
    const c = this.camera; const w = window.innerWidth; const h = window.innerHeight;
    this.calm = c.position.distanceToSquared(eye) < 1e-6;
    c.position.copy(eye); c.lookAt(look);
    if (Math.abs(x) + Math.abs(y) > 0.0005) c.setViewOffset(w, h, x * w, y * h, w, h); else { c.clearViewOffset(); c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
  }
  /** Petak di bawah titik layar. */
  tileAt(x: number, y: number): number | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2), this.camera);
    const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), new THREE.Vector3());
    if (!at) return null;
    for (let i = 0; i < 40; i++) for (const r of i % 10 ? [tileRect(i), lotRect(i)] : [tileRect(i)]) if (Math.abs(at.x - r.x) <= r.w / 2 && Math.abs(at.z - r.z) <= r.d / 2) return i;
    return null;
  }

  private tick(): void {
    const now = performance.now();
    if (this.eco) {
      const dice = this.tray.active; if (dice !== this.brisk) { this.brisk = dice; gsap.ticker.fps(dice ? 240 : ECO_FPS); }
      if (now - this.last < 1000 / (dice ? DICE_FPS : ECO_FPS) - 4 || this.idle) return;
    }
    const real = Math.min(0.1, (now - this.last) / 1000);
    this.last = now; this.stats.drawn++;
    if (!this.eco) this.adapt(real * 1000);
    const dt = real * tempo.rate;
    this.tray.prepare();
    const r = this.renderer;
    if (this.mode === 'show') {
      this.show.update(real);
      r.shadowMap.needsUpdate = true; r.setClearColor('#4fb7e6', 1); r.clear(); r.render(this.show.scene, this.show.camera);
    } else if (this.frozen && this.canFreeze()) {
      this.tray.update(dt); r.clear(); r.render(this.photoView, this.camera); this.drawTray();
    } else {
      this.frozen = false; sea.uniforms.t!.value += real;
      this.moveCamera(dt);
      this.city.update(real); this.tray.update(dt); this.updateCoins(dt); this.puffs.update(dt);
      for (const a of this.pawns.values()) { a.update(dt); this.shade(a); }
      this.dress(now);
      this.drawMini(real);
      this.focusRing.scale.setScalar(this.ringSize + Math.sin(now / 220) * 0.07);
      // Bayangan hanya dihitung ulang saat ada yang bergerak, selang satu frame. Nampan dadu punya bayangan sendiri.
      this.beat++;
      if (!this.tray.active && (this.beat % 30 === 0 || (this.beat % 2 === 0 && gsap.globalTimeline.getChildren(false).length > 0))) r.shadowMap.needsUpdate = true;
      r.setClearColor('#a9dc98', 1); r.clear();
      if (this.calm && this.canFreeze()) { this.takePhoto(); this.drawTray(); } else r.render(this.scene, this.camera);
      if (this.insetOn) {
        this.lean(0); this.focusRing.visible = false; for (const o of this.extras) o.visible = false;
        // Pemeran utama berdiri di samping landmark, hanya di dalam bingkai.
        const st = this.star; const old = st && { p: st.a.root.position.clone(), s: st.a.root.scale.x };
        if (st) { st.a.root.position.copy(st.at); st.a.root.scale.setScalar(st.size); this.shade(st.a, st.at.y); }
        this.dome.visible = true; r.setRenderTarget(this.insetTarget); r.clear(); r.render(this.scene, this.insetCam); r.setRenderTarget(null); this.dome.visible = false; if (st && old) { st.a.root.position.copy(old.p); st.a.root.scale.setScalar(old.s); this.shade(st.a); } this.lean(LEAN); this.focusRing.visible = true; for (const o of this.extras) o.visible = true;
        r.clearDepth(); r.render(this.overlay, this.overlayCam);
      }
    }
    this.onFrame();
  }
  private canFreeze(): boolean { return this.tray.lifted && !this.insetOn && !this.coins.length && !this.puffs.mesh.visible; }
  private takePhoto(): void {
    const r = this.renderer; const size = r.getDrawingBufferSize(new THREE.Vector2());
    if (this.photo?.image.width !== size.x || this.photo.image.height !== size.y) { this.photo?.dispose(); this.photo = new THREE.FramebufferTexture(size.x, size.y); (this.photoView.material as THREE.ShaderMaterial).uniforms.map!.value = this.photo; }
    this.camera.layers.disable(TRAY_LAYER); r.render(this.scene, this.camera); this.camera.layers.enable(TRAY_LAYER);
    r.copyFramebufferToTexture(this.photo!); this.frozen = true;
  }
  /** Siapkan foto dan shadernya lebih dulu, supaya nampan pertama tidak tersendat. */
  private warm(): void { this.takePhoto(); this.renderer.render(this.photoView, this.camera); this.drawTray(); this.frozen = false; }
  private drawTray(): void { const { layers } = this.camera; layers.set(TRAY_LAYER); this.renderer.clearDepth(); this.renderer.render(this.scene, this.camera); layers.enable(0); }
  private lean(x: number): void { for (const a of this.pawns.values()) a.tilt.rotation.x = x; this.arrow.visible = x !== 0 && this.marked !== null; this.board.lean(x === 0 ? 0 : -0.3); }
  /** Turunkan kerapatan piksel bila perangkat kewalahan. */
  private adapt(ms: number): void {
    this.stats.ms += (ms - this.stats.ms) * 0.05;
    if (++this.frames < 90) return;
    this.slow = this.stats.ms > 23 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 90 && this.ratio > 1 && !this.tray.active) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 0; this.frames = 0; this.renderer.setPixelRatio(this.ratio); this.warm(); try { localStorage.setItem(RATIO_KEY, JSON.stringify([this.ratio, Date.now()])); } catch { /* mode privat */ } }
  }

  // ── Bidak ────────────────────────────────────────────
  setup(s: GameState): void {
    for (const a of this.pawns.values()) this.scene.remove(a.root);
    for (const b of this.blobs.values()) this.scene.remove(b);
    for (const c of this.cages.values()) this.scene.remove(c);
    this.pawns.clear(); this.blobs.clear(); this.cages.clear(); this.mark(null);
    for (const p of s.players) { const a = new Actor(p.character); a.tilt.rotation.x = LEAN; a.root.scale.setScalar(PAWN); this.pawns.set(p.id, a); this.scene.add(a.root); a.root.traverse((o) => { o.castShadow = false; }); const b = new THREE.Mesh(BLOB, BLOB_MAT); this.blobs.set(a, b); this.scene.add(b); }
    this.board.sync(s); this.board.syncLandmarks(s); this.arrange(s, true);
  }
  /** Tandai bidak pemain yang sedang mendapat giliran. */
  mark(id: number | null, color = '#ffc93a'): void { this.marked = id; this.arrow.visible = id !== null; ((this.arrow.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(color); }
  /** Panah dan jeruji mengikuti bidak tiap frame. */
  private dress(now: number): void {
    const a = this.marked === null ? undefined : this.pawns.get(this.marked);
    if (a) { this.arrow.position.copy(a.root.position); this.arrow.position.y += 3.35 * a.root.scale.y + 0.5 + Math.sin(now / 190) * 0.14; for (const m of this.arrow.children) m.rotation.y = now / 620; }
    for (const [id, c] of this.cages) { const p = this.pawns.get(id)!.root; c.position.set(p.position.x, TOP, p.position.z); c.scale.setScalar(p.scale.x); c.visible = p.visible; }
  }
  private cage(id: number, on: boolean): void {
    const old = this.cages.get(id);
    if (!on) { if (old) { this.scene.remove(old); this.cages.delete(id); } return; }
    if (old) return;
    const g = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: '#2b3f55' });
    // Condong seperti bidaknya, supaya terlihat sebagai pintu sel dari kamera papan yang tinggi.
    g.rotation.x = LEAN;
    for (const x of [-0.92, -0.46, 0, 0.46, 0.92]) { const b = new THREE.Mesh(CAGE_BAR, mat); b.position.set(x, 1.4, 0.95); g.add(b); }
    for (const y of [0.1, 2.75]) { const r = new THREE.Mesh(CAGE_RAIL, mat); r.position.set(0, y, 0.95); g.add(r); }
    this.cages.set(id, g); this.scene.add(g);
  }
  private shade(a: Actor, floor = TOP): void {
    const b = this.blobs.get(a); if (!b) return; const p = a.root.position; const h = Math.max(0, p.y - floor);
    b.visible = a.root.visible; b.position.set(p.x + h * 0.32, floor + 0.016, p.z - h * 0.38); b.scale.setScalar(a.root.scale.x * Math.max(0.35, 1 - h * 0.28));
  }
  private spot(s: GameState, id: number): THREE.Vector3 {
    const here = s.players.filter((p) => !p.bankrupt && p.pos === s.players[id]!.pos).map((p) => p.id);
    const q = standAt(s.players[id]!.pos, here.indexOf(id), here.length);
    return new THREE.Vector3(q.x, TOP, q.z);
  }
  /** Rapikan bidak yang berbagi petak. */
  arrange(s: GameState, instant = false): void {
    for (const p of s.players) {
      const a = this.pawns.get(p.id)!;
      a.root.visible = !p.bankrupt; this.cage(p.id, p.inJail && !p.bankrupt);
      if (p.bankrupt) continue;
      const q = this.spot(s, p.id);
      const n = s.players.filter((o) => !o.bankrupt && o.pos === p.pos).length;
      const k = PAWN * (n > 4 ? 0.7 : n > 1 ? 0.82 : 1);
      gsap.killTweensOf(a.root.position);
      if (instant) { a.root.position.copy(q); a.root.scale.setScalar(k); } else { gsap.to(a.root.position, { x: q.x, y: q.y, z: q.z, duration: 0.35, ease: 'power2.inOut' }); gsap.to(a.root.scale, { x: k, y: k, z: k, duration: 0.35, ease: 'power2.inOut' }); }
    }
  }
  /** Lingkaran penanda petak; `big` untuk petak yang sedang dipilih. */
  focus(tile: number | null, big = false): void {
    this.ringSize = big ? 1.7 : 1;
    if (tile === null) { gsap.to(this.focusRing.material, { opacity: 0, duration: 0.2 }); return; }
    const q = standAt(tile); this.focusRing.position.set(q.x, TOP + 0.02, q.z); this.focusRing.material.opacity = 0.9;
  }
  async walk(id: number, from: number, steps: number, onStep: (left: number) => void): Promise<void> {
    const a = this.pawns.get(id)!;
    const n = Math.abs(steps); const dir = Math.sign(steps);
    // Perjalanan jauh dipercepat agar tempo terjaga.
    const per = n > 14 ? 0.085 : n > 8 ? 0.14 : 0.175;
    gsap.killTweensOf([a.root.position, a.root.scale]);
    gsap.to(a.root.scale, { x: PAWN, y: PAWN, z: PAWN, duration: 0.25 });
    const pts = Array.from({ length: n }, (_, i) => { const q = standAt((((from + dir * (i + 1)) % 40) + 40) % 40); return new THREE.Vector3(q.x, TOP, q.z); });
    await a.travel(pts, per, n > 14 ? 0.5 : 0.66, (i) => { this.puffs.ring(pts[i - 1]!, i === n ? 11 : 4, 0.28, i === n ? 0.2 : 0.11); onStep(n - i); });
    a.feel('idle'); a.faceCamera();
  }
  async fly(id: number, tile: number): Promise<void> {
    const a = this.pawns.get(id)!; const q = standAt(tile);
    a.feel('shock');
    void tween(a.spin, { v: Math.PI * 4, duration: 0.85, ease: 'power1.inOut' }).then(() => { a.spin.v = 0; });
    await a.hop(new THREE.Vector3(q.x, TOP, q.z), 0.85, 5); a.faceCamera(); this.puffs.ring(a.root.position, 12);
    a.feel('sad', 2.2);
  }
  screen(p: THREE.Vector3): { x: number; y: number } {
    const cam = this.mode === 'show' ? this.show.camera : this.camera;
    const q = p.clone().project(cam);
    return { x: ((q.x + 1) / 2) * window.innerWidth, y: ((1 - q.y) / 2) * window.innerHeight };
  }
  pawnTop(id: number): THREE.Vector3 { const a = this.pawns.get(id)!; return a.root.position.clone().add(new THREE.Vector3(0, 3.05 * a.root.scale.y, 0)); }
  tileTop(tile: number): THREE.Vector3 { const r = tileRect(tile); return new THREE.Vector3(r.x, TOP + 0.4, r.z); }

  // ── Koin ─────────────────────────────────────────────
  burst(at: THREE.Vector3, n = 22): void {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2; const v = 1.5 + Math.random() * 2.5; this.coin({ p: at.clone(), v: new THREE.Vector3(Math.cos(a) * v, 5 + Math.random() * 4.5, Math.sin(a) * v * 0.7), spin: Math.random() * 9, life: 1.4, to: null, from: at.clone(), delay: Math.random() * 0.15 }); }
  }
  async stream(from: THREE.Vector3, to: THREE.Vector3, n = 10): Promise<void> {
    for (let i = 0; i < n; i++) this.coin({ p: from.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 1.6, 3 + Math.random() * 1.5, 0), spin: Math.random() * 9, life: 0.6, to: to.clone(), from: from.clone(), delay: i * 0.035 });
    await wait(0.62 + n * 0.035);
  }
  private coin(c: Coin): void { this.coins.push(c); if (this.coins.length > MAX_COINS) this.coins.shift(); }
  private updateCoins(dt: number): void {
    if (!this.coins.length && !this.coinMeshes[0]!.visible) return;
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler();
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i]!;
      if ((c.delay -= dt) > 0) continue;
      c.life -= dt; c.spin += dt * 12;
      if (c.life <= 0) { this.coins.splice(i, 1); continue; }
      if (c.to) { const t = 1 - c.life / 0.6; c.p.lerpVectors(c.from, c.to, t * t * (3 - 2 * t)); c.p.y += Math.sin(t * Math.PI) * c.v.y * 0.75; c.p.x += Math.sin(t * Math.PI) * c.v.x; } else { c.v.y -= 17 * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < TOP + 0.15 && c.v.y < 0) { c.p.y = TOP + 0.15; c.v.y *= -0.45; c.v.x *= 0.6; c.v.z *= 0.6; } }
    }
    for (let i = 0; i < MAX_COINS; i++) {
      const c = this.coins[i];
      const s = c && c.delay <= 0 ? Math.min(1, c.life * 5) : 0;
      if (c) m.compose(c.p, q.setFromEuler(e.set(0.3, c.spin, 0)), new THREE.Vector3(s, s, s)); else m.makeScale(0, 0, 0);
      for (const mesh of this.coinMeshes) mesh.setMatrixAt(i, m);
    }
    for (const mesh of this.coinMeshes) { mesh.instanceMatrix.needsUpdate = true; mesh.visible = this.coins.length > 0; }
  }

  // ── Kamera sisipan ───────────────────────────────────
  /** Buka bingkai miring yang mendekati `focus`; kembalikan letaknya di layar. */
  openInset(focus: THREE.Vector3, radius: number, star?: number, beside?: { tile: number }): InsetRect {
    // Bidak lain di dekat pusat perhatian jangan menghalangi.
    this.extras = [...this.pawns].filter(([id, a]) => id !== star && a.root.visible && a.root.position.distanceTo(focus) < 3.6).flatMap(([, a]) => [a.root, this.blobs.get(a)!]);
    this.insetId++;
    const vw = window.innerWidth; const vh = window.innerHeight;
    const h = Math.min(vh * 0.58, vw * 0.46); const w = h * 1.12;
    const right = this.screen(focus).x < vw / 2;
    const x = right ? vw * 0.71 : vw * 0.29; const y = vh * 0.45;
    const tilt = right ? 0.05 : -0.05;
    this.star = null;
    if (star !== undefined && beside) { const s = focus.x > 0 ? -1 : 1; const r = tileRect(beside.tile); const flat = r.side === 'front' || r.side === 'back'; this.star = { a: this.pawns.get(star)!, at: new THREE.Vector3(focus.x - s * 1.02, flat ? TOP : 0.24, focus.z + (flat ? 1.0 : 0.5)), size: 0.66 }; }
    // Kamera rendah dari arah depan, menghadap ke dalam papan agar kota terlihat di belakang.
    const side = focus.x > 0 ? -1 : 1;
    const goal = focus.clone().add(new THREE.Vector3(side * radius * 0.62, radius * 0.62, radius * 1.3));
    const start = goal.clone().add(new THREE.Vector3(side * radius * 0.9, radius * 0.7, radius * 0.8));
    const look = focus.clone().add(new THREE.Vector3(0, radius * 0.15, 0));
    const u = { t: 0 };
    const aim = () => { this.insetCam.position.lerpVectors(start, goal, u.t); this.insetCam.lookAt(look); };
    aim();
    gsap.to(u, { t: 1, duration: 1.9, ease: 'power3.out', onUpdate: aim });
    this.insetOn = true; this.frame.visible = true;
    this.frame.position.set(x, vh - y, 0); this.frame.rotation.z = tilt * 3;
    gsap.killTweensOf([this.frame.scale, this.frame.rotation]);
    gsap.fromTo(this.frame.scale, { x: w * 0.1, y: h * 0.1 }, { x: w, y: h, z: 1, duration: 0.32, ease: 'back.out(1.5)' });
    gsap.to(this.frame.rotation, { z: tilt, duration: 0.32 });
    return { x: x - w / 2, y: y - h / 2, w, h };
  }
  get inset(): number { return this.insetId; }
  async closeInset(id: number): Promise<void> {
    if (id !== this.insetId) return;
    await tween(this.frame.scale, { x: 1, y: 1, duration: 0.18, ease: 'power2.in' });
    if (id !== this.insetId) return;
    this.insetOn = false; this.frame.visible = false; this.star = null;
  }
  closeInsetNow(): void { this.insetId++; this.star = null; this.insetOn = false; this.frame.visible = false; this.onFrame = () => {}; }
  /** Bangunan terbaru jatuh satu per satu ke kavelingnya. */
  dropBuildings(tile: number, count = 1): void {
    this.board.buildings(tile).slice(-count).forEach((b, i) => this.drop(b, i * 0.16));
  }
  private drop(b: THREE.Object3D, late: number): void {
    const y = b.position.y; const s = b.scale.x;
    gsap.delayedCall(0.45 + late, () => { this.puffs.ring(b.getWorldPosition(new THREE.Vector3()).setY(0.2), 7, 0.32, 0.17); });
    gsap.fromTo(b.position, { y: y + 3.5 }, { y, duration: 0.55, ease: 'bounce.out', delay: 0.25 + late });
    gsap.fromTo(b.scale, { x: s * 1.25, y: s * 0.6, z: s * 1.25 }, { x: s, y: s, z: s, duration: 0.4, ease: 'elastic.out(1,0.5)', delay: 0.62 + late });
  }
  raiseFlag(tile: number): void { const f = this.board.lotGroup(tile).children.find((c) => c.userData.flag); if (f) gsap.from(f.scale, { y: 0.01, duration: 0.7, ease: 'elastic.out(1,0.5)', delay: 0.55 }); }
  /** Landmark kota muncul dari tanah: berputar, membesar, lalu kembali ke ukuran kavelingnya. */
  reveal(tile: number, hold: number): void {
    const o = this.board.landmark(tile); if (!o) return;
    const s = o.scale.x; const u = { k: 0.001, spin: -Math.PI * 1.5 };
    const set = () => { o.scale.setScalar(s * u.k); o.rotation.y = u.spin; };
    set(); this.puffs.ring(this.lotPos(tile).setY(0.2), 14, 0.55, 0.26);
    gsap.timeline({ onUpdate: set })
      .to(u, { k: 1.4, duration: 0.95, ease: 'elastic.out(1,0.55)' }, 0.18)
      .to(u, { spin: 0, duration: 1.15, ease: 'power3.out' }, 0.18)
      .to(u, { k: 1, duration: 0.4, ease: 'power2.inOut' }, Math.max(1.35, hold));
    gsap.delayedCall(0.32, () => this.puffs.ring(this.lotPos(tile).setY(0.2), 10, 0.7, 0.2));
  }
  /** Tampilkan landmark berputar di kanvas kartu selama kanvas itu masih ada di halaman. */
  showMini(tile: number, cv: HTMLCanvasElement): void {
    const dom = this.renderer.domElement; const px = Math.floor(Math.min(640, dom.width, dom.height, Math.max(200, cv.clientWidth * this.renderer.getPixelRatio()))); cv.width = cv.height = px;
    const scene = new THREE.Scene(); const key = new THREE.DirectionalLight('#fff4e0', 2.3); key.position.set(-4, 5, 4); scene.add(key, new THREE.HemisphereLight('#f4faff', '#8fa3b8', 1.25));
    const o = model(landmarkId(tile), 0.02); const body = new THREE.Group(); o.traverse((m) => { m.castShadow = m.receiveShadow = false; }); body.add(o); scene.add(body);
    // Bagian bukit yang tertanam di bawah alas tidak dihitung.
    const box = new THREE.Box3().setFromObject(o); box.min.y = Math.max(0, box.min.y); const tall = box.max.y - box.min.y;
    const rad = Math.hypot(Math.max(-box.min.x, box.max.x), Math.max(-box.min.z, box.max.z)) * 0.88; const sin = Math.sin(MINI_TILT); const cos = Math.cos(MINI_TILT);
    // Satuan dunia per rem: tinggi paling banyak 15,5 rem dan lebar 14,5 rem, jadi landmark tinggi menjulang keluar dari prangko.
    const k = Math.max((tall * cos + rad * sin * 2) / 15.5, (rad * 2) / 14.5); const far = (k * MINI_REM) / 2 / Math.tan(THREE.MathUtils.degToRad(13));
    // Tepi depan alas selalu di garis yang sama, sedikit di atas dasar kanvas.
    const look = box.min.y + ((MINI_REM / 2 - 1.3) * k - rad * sin) / cos;
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60); cam.position.set(0, look + sin * far, cos * far); cam.lookAt(0, look, 0); this.mini = { cv, px, scene, cam, body, age: 0 };
  }
  private drawMini(dt: number): void {
    const m = this.mini; if (!m) return; if (!m.cv.isConnected) { this.mini = null; return; }
    m.age += dt; const t = Math.min(1, m.age / 0.7); const pop = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
    m.body.scale.setScalar(Math.max(0.001, pop)); m.body.rotation.y = -0.45 + m.age * 0.7 - (1 - t) ** 2 * 3;
    // Digambar di sudut kanvas utama sebelum papan, lalu disalin: tidak perlu mengubah ukuran renderer.
    const r = this.renderer; const px = r.getPixelRatio(); const s = m.px / px; const h = r.domElement.height;
    r.setViewport(0, 0, s, s); r.setScissor(0, 0, s, s); r.setScissorTest(true); r.setClearColor(0, 0); r.clear(); r.render(m.scene, m.cam);
    const c = m.cv.getContext('2d')!; c.clearRect(0, 0, m.px, m.px); c.drawImage(r.domElement, 0, h - m.px, m.px, m.px, 0, 0, m.px, m.px);
    r.setScissorTest(false); r.setViewport(0, 0, window.innerWidth, window.innerHeight);
  }
  lotPos(tile: number): THREE.Vector3 { const r = lotRect(tile); return new THREE.Vector3(r.x, 0.5, r.z); }
}
