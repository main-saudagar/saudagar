import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOARD, isProperty } from '../engine/board';
import { dollar } from '../engine/format';
import { ownsGroup, rentOf } from '../engine/rules';
import type { GameState } from '../engine/types';
import { geometry, model } from './assets';
import { Kit } from './kit';
import { D, TOP, W, lotRect, tileRect } from './layout';
import { landmarkId } from './landmarks';
import { buildMap, type Landmarks, type WorldMap } from './map';
import { PX, drawFace } from './tileArt';
import { CHARS } from './theme';
import { instanced, stylize } from './toon';

const GOLD = new THREE.Color('#f5be3b');
const HOUSE_SCALE = 0.96;

export class Board {
  readonly group = new THREE.Group();
  readonly landmarks: Landmarks;
  private readonly map: WorldMap;
  private readonly faces: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; key: string }[] = [];
  private readonly bodies: { mesh: THREE.InstancedMesh; index: number }[] = [];
  private readonly lots: { group: THREE.Group; key: string }[] = [];
  private readonly decos = new Map<number, THREE.Object3D>();
  private tilt = -0.3;
  private signs: THREE.InstancedMesh[] = [];
  private readonly signIndex = new Map<number, number>();
  private readonly signText: THREE.MeshBasicMaterial;

  constructor(anisotropy: number) {
    const k = new Kit();
    // Alas papan berbingkai emas.
    k.box(W + 0.5, 0.3, D + 0.5, '#0f4c6e', { p: [0, 0.0, 0] }, 0.14);
    k.box(W + 0.62, 0.12, D + 0.62, '#f5be3b', { p: [0, 0.06, 0] }, 0.05);
    k.box(W + 0.36, 0.1, D + 0.36, '#0b3450', { p: [0, 0.13, 0] }, 0.04);
    this.group.add(stylize(k.mesh('alas')));

    const sizes = new Map<string, number[]>();
    for (let i = 0; i < 40; i++) {
      const r = tileRect(i);
      const key = `${r.w}x${r.d}`;
      sizes.set(key, [...(sizes.get(key) ?? []), i]);
    }
    for (const [key, ids] of sizes) {
      const [w, d] = key.split('x').map(Number) as [number, number];
      const g = new Kit().add(new RoundedBoxGeometry(w - 0.07, 0.3, d - 0.07, 3, 0.1), '#ffffff').build();
      const mats = ids.map((i) => { const r = tileRect(i); return new THREE.Matrix4().makeTranslation(r.x, TOP - 0.15, r.z); });
      const inst = instanced(g, mats, 0.03, ids.map(() => GOLD));
      this.group.add(inst);
      ids.forEach((id, index) => { this.bodies[id] = { mesh: inst.children[0] as THREE.InstancedMesh, index }; });
    }
    for (let i = 0; i < 40; i++) {
      const r = tileRect(i);
      const cv = document.createElement('canvas');
      cv.width = Math.round((r.w - 0.24) * PX); cv.height = Math.round((r.d - 0.24) * PX);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropy;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(r.w - 0.24, r.d - 0.24), new THREE.MeshBasicMaterial({ map: tex }));
      face.rotation.x = -Math.PI / 2;
      face.position.set(r.x, TOP + 0.006, r.z);
      this.group.add(face);
      this.faces.push({ cv, tex, key: '' });
      const lot = new THREE.Group();
      const lr = lotRect(i);
      lot.position.set(lr.x, 0.16, lr.z);
      this.group.add(lot);
      this.lots.push({ group: lot, key: '' });
    }
    this.signText = new THREE.MeshBasicMaterial({ map: this.signTexture(anisotropy), transparent: true });
    this.buildPads();
    const map = (this.map = buildMap());
    this.landmarks = map.landmarks;
    this.group.add(map.group);
  }

  private signTexture(anisotropy: number): THREE.CanvasTexture {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 80;
    const c = cv.getContext('2d')!;
    c.font = '800 62px "Bricolage Grotesque Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#c2263d'; c.fillText('DIJUAL', 128, 44, 240);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
    return t;
  }

  /** Alas kaveling dan hiasan petak bukan-kota. */
  private buildPads(): void {
    const k = new Kit();
    const deco: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 40; i++) {
      const t = BOARD[i]!;
      if (i % 10 === 0) continue;
      const r = lotRect(i);
      const front = r.side === 'front';
      const green = isProperty(t) && t.kind === 'city';
      k.box(r.w - 0.1, 0.16, r.d - 0.08, front ? '#f0cf8a' : '#dfe9ee', { p: [r.x, 0.08, r.z] }, 0.05);
      k.box(r.w - 0.24, 0.06, r.d - 0.22, green ? '#5cb85a' : '#9fc4d6', { p: [r.x, 0.16, r.z] }, 0.03);
      const id = t.kind === 'card' ? `lot_${t.deck}` : t.kind === 'tax' ? 'lot_pajak' : t.kind === 'utility' || t.kind === 'transport' ? landmarkId(i) : null;
      if (id) {
        const s = (t.kind === 'transport' ? 1.05 : 1.12) * (r.side === 'left' || r.side === 'right' ? 0.9 : 1);
        // Pelabuhan dan perusahaan berdiri sendiri supaya bisa dianimasikan saat dibeli.
        if (isProperty(t)) { const o = model(id, 0.03); o.scale.setScalar(s); o.position.set(r.x, 0.18, r.z - 0.1); this.decos.set(i, o); this.group.add(o); continue; }
        deco.push(geometry(id).clone().applyMatrix4(new THREE.Matrix4().makeScale(s, s, s).setPosition(r.x, 0.18, r.z - 0.1)));
      }
    }
    this.group.add(stylize(k.mesh('kaveling'), 0.025), stylize(new THREE.Mesh(mergeGeometries(deco)!), 0.03));
    // Papan DIJUAL: satu instans per kota, disembunyikan dengan skala nol saat terjual.
    const cities = BOARD.filter((t) => t.kind === 'city').map((t) => t.id);
    const signs = instanced(geometry('sign'), cities.map((id) => this.signMatrix(id)), 0.028).children as THREE.InstancedMesh[];
    const text = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.29).translate(0, 0.52, 0.056), this.signText, cities.length);
    cities.forEach((id, i) => { text.setMatrixAt(i, this.signMatrix(id)); this.signIndex.set(id, i); });
    this.signs = [...signs, text]; this.group.add(...this.signs);
  }

  private signMatrix(id: number, shown = true): THREE.Matrix4 {
    const r = lotRect(id); const s = shown ? (r.side === 'left' || r.side === 'right' ? 1.05 : 1.25) : 0;
    return new THREE.Matrix4().compose(new THREE.Vector3(r.x, 0.16, r.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.22, 0, 0)), new THREE.Vector3(s, s, s));
  }
  /** Samakan ubin dan kaveling dengan state; hanya yang berubah digambar ulang. */
  sync(s: GameState, only?: number[]): void {
    for (const id of only ?? BOARD.keys()) { this.syncFace(s, id); this.syncLot(s, id); }
  }
  private syncFace(s: GameState, id: number): void {
    const h = s.holdings[id];
    const owner = h?.owner ?? null;
    const t = BOARD[id]!;
    const rent = owner === null ? null
      : t.kind === 'utility' ? `${dollar(rentOf(s, id, 1))}×` : dollar(rentOf(s, id));
    const key = `${owner}|${rent}`;
    const f = this.faces[id]!;
    if (f.key === key) return;
    f.key = key;
    const ch = owner === null ? null : s.players[owner]!.character;
    drawFace(f.cv, id, tileRect(id).side === 'left' || tileRect(id).side === 'right', {
      rent, ownerColor: ch === null ? null : CHARS[ch]!.color,
    });
    const c = f.cv.getContext('2d')!; c.globalCompositeOperation = 'destination-over'; c.fillStyle = ch === null ? '#f5be3b' : CHARS[ch]!.color; c.fillRect(0, 0, f.cv.width, f.cv.height); c.globalCompositeOperation = 'source-over';
    f.tex.needsUpdate = true;
    const b = this.bodies[id]!;
    b.mesh.setColorAt(b.index, ch === null ? GOLD : new THREE.Color(CHARS[ch]!.color));
    b.mesh.instanceColor!.needsUpdate = true;
  }
  private syncLot(s: GameState, id: number): void {
    const t = BOARD[id]!;
    if (!isProperty(t)) return;
    const h = s.holdings[id]!;
    this.map.setPin(id, h.owner === null ? null : CHARS[s.players[h.owner]!.character]!.color);
    const key = `${h.owner}|${h.houses}`;
    const lot = this.lots[id]!;
    if (lot.key === key) return;
    lot.key = key;
    lot.group.clear();
    const side = lotRect(id).side;
    const narrow = side === 'left' || side === 'right';
    const sign = this.signIndex.get(id);
    if (sign !== undefined) for (const m of this.signs) { m.setMatrixAt(sign, this.signMatrix(id, h.owner === null)); m.instanceMatrix.needsUpdate = true; }
    if (h.owner === null) return;
    const color = new THREE.Color(CHARS[s.players[h.owner]!.character]!.color);
    const flag = instanced(geometry('flag'), [new THREE.Matrix4().compose(
      new THREE.Vector3(t.kind === 'city' ? -0.82 : 0.72, 0, narrow ? -0.4 : -0.45), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1).multiplyScalar(h.houses ? 0.85 : 1.15))], 0.028, [color]);
    flag.userData.flag = true; lot.group.add(flag);
    if (t.kind === 'city') {
      // Landmark kota berdiri di tengah kaveling; setelah ada bangunan ia bergeser memberi tempat.
      const mark = model(landmarkId(id), 0.024); const k = narrow ? 0.88 : 1;
      if (h.houses === 0) { mark.scale.setScalar(0.98 * k); mark.position.set(0.1, 0, -0.02); } else if (h.houses === 5) { mark.scale.setScalar(0.66 * k); mark.position.set(0.62, 0, 0.08); } else { mark.scale.setScalar(0.76 * k); mark.position.set(0.1, 0, -0.32); }
      mark.userData.landmark = true; mark.rotation.x = this.tilt * 0.6; lot.group.add(mark);
    }
    if (t.kind !== 'city' || h.houses === 0) return;
    if (h.houses === 5) {
      const hotel = model('hotel', 0.03);
      hotel.scale.setScalar(narrow ? 0.72 : 0.82);
      hotel.position.set(-0.24, 0, -0.05);
      hotel.userData.building = true; hotel.rotation.x = this.tilt;
      lot.group.add(hotel);
      return;
    }
    for (let i = 0; i < h.houses; i++) {
      const m = model('house', 0.024);
      m.position.set(-0.68 + i * 0.46, 0, narrow ? 0.4 : 0.42);
      m.scale.setScalar(HOUSE_SCALE * (narrow ? 0.72 : 0.8));
      m.userData.building = true; m.rotation.x = this.tilt;
      lot.group.add(m);
    }
  }
  /** Bangunan ikut condong agar fasadnya terlihat dari kamera papan. */
  lean(x: number): void { this.tilt = x; for (const l of this.lots) for (const c of l.group.children) { if (c.userData.building) c.rotation.x = x; else if (c.userData.landmark) c.rotation.x = x * 0.6; } }
  /** Model yang mewakili petak: landmark kota, atau hiasan pelabuhan dan perusahaan. */
  landmark(id: number): THREE.Object3D | undefined { return this.lots[id]!.group.children.find((c) => c.userData.landmark) ?? this.decos.get(id); }
  buildings(id: number): THREE.Object3D[] { return this.lots[id]!.group.children.filter((c) => c.userData.building); }
  lotGroup(id: number): THREE.Group { return this.lots[id]!.group; }
  syncLandmarks(s: GameState): void {
    for (const [g, l] of Object.entries(this.landmarks)) {
      const full = s.players.find((p) => !p.bankrupt && ownsGroup(s, p.id, l.group));
      this.landmarks[g as keyof Landmarks].setOwner(full ? CHARS[full.character]!.color : null);
    }
  }
}
