/** Kota kecil di luar papan. */
import * as THREE from 'three';
import { geometry, model } from './assets';
import { D, W } from './layout';
import { instanced } from './toon';

const HX = W / 2 + 4.6;
const HZ = D / 2 + 3.9;
const ROAD = 1.9;
/** Letak matahari papan; arah bayangan mobil mengikutinya. */
export const SUN = new THREE.Vector3(-11, 22, 13);

/**
 * Bayangan datar sebuah mobil: siluetnya diproyeksikan ke tanah searah matahari, relatif ke letak mobil.
 * Peta bayangan tidak dihitung tiap frame, jadi benda yang terus bergerak akan ngadat bila memakainya.
 */
function groundShadow(g: THREE.BufferGeometry, turn: THREE.Quaternion, scale: number): THREE.ShapeGeometry {
  const at = g.getAttribute('position'); const v = new THREE.Vector3(); const pts: THREE.Vector2[] = [];
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i).multiplyScalar(scale).applyQuaternion(turn);
    pts.push(new THREE.Vector2(v.x - (SUN.x / SUN.y) * v.y, -(v.z - (SUN.z / SUN.y) * v.y)));
  }
  // Selubung cembung (monotone chain).
  pts.sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: THREE.Vector2[]) => {
    const h: THREE.Vector2[] = [];
    for (const p of list) {
      while (h.length > 1) { const a = h[h.length - 2]!; const b = h[h.length - 1]!; if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 1e-6) break; h.pop(); }
      h.push(p);
    }
    return h.slice(0, -1);
  };
  const shape = new THREE.ShapeGeometry(new THREE.Shape([...half(pts), ...half(pts.reverse())]));
  shape.rotateX(-Math.PI / 2); return shape;
}

function groundTexture(size: { w: number; d: number }): THREE.CanvasTexture {
  const k = 26;
  const cv = document.createElement('canvas'); cv.width = size.w * k; cv.height = size.d * k;
  const c = cv.getContext('2d')!;
  c.scale(k, k); c.translate(size.w / 2, size.d / 2);
  c.fillStyle = '#a9dc98'; c.fillRect(-size.w, -size.d, size.w * 2, size.d * 2);
  // Paving.
  c.strokeStyle = '#9fd38e'; c.lineWidth = 0.05;
  for (let x = -60; x < 60; x += 0.8) { c.beginPath(); c.moveTo(x, -60); c.lineTo(x, 60); c.stroke(); }
  for (let z = -60; z < 60; z += 0.8) { c.beginPath(); c.moveTo(-60, z); c.lineTo(60, z); c.stroke(); }
  // Taman.
  c.fillStyle = '#7fca6c';
  const park = (x: number, z: number, w: number, d: number) => { c.fillStyle = '#f3e2b0'; c.beginPath(); c.roundRect(x - 0.15, z - 0.15, w + 0.3, d + 0.3, 0.8); c.fill(); c.fillStyle = '#7fca6c'; c.beginPath(); c.roundRect(x, z, w, d, 0.7); c.fill(); };
  for (const s of [-1, 1]) { park(s * (HX + 1.6) - (s < 0 ? 7 : 0), -7, 7, 6); park(s * (HX + 1.6) - (s < 0 ? 7 : 0), 3, 7, 5); }
  park(-8, -HZ - 7, 7, 5.4); park(4, -HZ - 7, 6, 5.4);
  // Jalan melingkar dan cabangnya.
  const road = (draw: () => void) => { c.strokeStyle = '#f4f1e6'; c.lineWidth = ROAD + 0.3; draw(); c.strokeStyle = '#6f8296'; c.lineWidth = ROAD; draw(); c.strokeStyle = '#ffffff'; c.lineWidth = 0.09; c.setLineDash([0.7, 0.6]); draw(); c.setLineDash([]); };
  const line = (...p: number[]) => () => { c.beginPath(); c.moveTo(p[0]!, p[1]!); c.lineTo(p[2]!, p[3]!); c.stroke(); };
  road(line(-60, -HZ, 60, -HZ)); road(line(-HX, -60, -HX, 60)); road(line(HX, -60, HX, 60));
  c.fillStyle = '#6f8296'; for (const s of [-1, 1]) c.fillRect(s * HX - ROAD / 2, -HZ - ROAD / 2, ROAD, ROAD);
  c.fillStyle = '#ffffff';
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { c.fillRect(s * (HX - 1.8) - 0.3, -HZ - 0.8 + i * 0.36, 0.6, 0.2); c.fillRect(s * HX - 0.8 + i * 0.36, -HZ + 1.4, 0.2, 0.6); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class City {
  readonly group = new THREE.Group();
  private readonly cars: { o: THREE.Object3D; shade: THREE.Object3D; lane: number; speed: number; t: number }[] = [];

  constructor() {
    const size = { w: 78, d: 62 };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(size.w, size.d), new THREE.MeshToonMaterial({ map: groundTexture(size) }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.14; ground.receiveShadow = true;
    this.group.add(ground);

    let seed = 5;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const place = (x: number, z: number, s = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, -0.13, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
    const spots: Record<string, THREE.Matrix4[]> = { tower_a: [], tower_b: [], tower_c: [], tree: [], palm: [], lamp: [] };
    const put = (id: string, ...a: Parameters<typeof place>) => spots[id]!.push(place(...a));
    // Gedung di seberang jalan, makin tinggi ke belakang.
    for (let i = 0; i < 12; i++) { const x = -26 + i * 4.7 + rnd(); if (Math.abs(Math.abs(x) - HX) < 2.2) continue; put(['tower_a', 'tower_b', 'tower_c'][i % 3]!, x, -HZ - 9 - rnd() * 1.5, 1.15 + rnd() * 0.4); put(['tower_b', 'tower_a', 'tower_b'][i % 3]!, x + 2, -HZ - 13.5, 1.6 + rnd() * 0.7); }
    for (const s of [-1, 1]) for (const [z, id] of [[-12.4, 'tower_a'], [-9.3, 'tower_c'], [0.9, 'tower_b'], [9.8, 'tower_a'], [13, 'tower_c']] as const) { put(id, s * (HX + 3.4), z, 1 + rnd() * 0.25); put('tower_b', s * (HX + 7.5), z + 1, 1.2 + rnd() * 0.4); }
    for (const s of [-1, 1]) for (const [x, z, w, d] of [[HX + 1.8, -6.7, 6.4, 5.4], [HX + 1.8, 3.3, 6.4, 4.4]] as const) for (let i = 0; i < 11; i++) put(rnd() > 0.3 ? 'tree' : 'palm', s * (x + rnd() * w), z + rnd() * d, 0.95 + rnd() * 0.45, rnd() * 6);
    for (const x0 of [-7.7, 4.3]) for (let i = 0; i < 10; i++) put('tree', x0 + rnd() * 6, -HZ - 6.7 + rnd() * 4.8, 1 + rnd() * 0.4, rnd() * 6);
    for (let i = -4; i <= 4; i++) { put('lamp', i * 3.4 + 1.7, -HZ + 1.25, 1.1); if (i > -4) put('tree', i * 3.4, -HZ - 1.45, 0.8, i); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { put('lamp', s * (HX - 1.25), -8 + i * 3.6, 1); put(i % 2 ? 'palm' : 'tree', s * (HX + 1.35), -9.6 + i * 3.9, 0.8, i); }
    // Hijau di sela kaveling dan sudut papan.
    for (const s of [-1, 1]) {
      for (const [x, z, id, k] of [[W / 2 + 1.1, -D / 2 + 1.2, 'tree', 0.95], [W / 2 + 2.3, -D / 2 + 0.4, 'palm', 1], [W / 2 - 1.2, -D / 2 - 1.1, 'palm', 1.05], [W / 2 + 0.4, -D / 2 - 1.5, 'tree', 0.9], [W / 2 + 2.65, -4.4, 'tree', 0.65], [W / 2 + 2.65, 0.1, 'palm', 0.75], [W / 2 + 2.65, 4.6, 'tree', 0.65]] as const) put(id, s * x, z, k, x + z);
    }
    for (const [id, m] of Object.entries(spots)) this.group.add(instanced(geometry(id), m, 0.035));

    const police = model('police'); police.position.set(W / 2 + 1.35, -0.13, D / 2 - 1.7); police.rotation.y = -0.25; police.scale.setScalar(0.72); this.group.add(police);
    const colors = ['#e0304a', '#f5be3b', '#2f9df0', '#ffffff', '#2f9e4a', '#ee7a1c'];
    const dark = new THREE.MeshBasicMaterial({ color: '#14324a', transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    colors.forEach((c, i) => {
      const o = instanced(geometry('car'), [new THREE.Matrix4()], 0.03, [new THREE.Color(c)]);
      o.scale.setScalar(1.15);
      o.children[0]!.castShadow = false;
      const shade = new THREE.Mesh(new THREE.BufferGeometry(), dark);
      this.group.add(o, shade);
      this.cars.push({ o, shade, lane: i % 3, speed: (1.6 + (i % 3) * 0.35) * (i % 2 ? 1 : -1), t: i * 11 });
    });
    this.update(0);
    // Arah tiap mobil tetap, jadi bayangannya cukup dihitung sekali.
    for (const c of this.cars) (c.shade as THREE.Mesh).geometry = groundShadow(geometry('car'), c.o.quaternion, c.o.scale.x);
  }
  update(dt: number): void {
    for (const c of this.cars) {
      c.t += dt * c.speed;
      const span = 60; const u = (((c.t % span) + span) % span) - span / 2;
      const dir = Math.sign(c.speed);
      if (c.lane === 0) { c.o.position.set(u, -0.13, -HZ + dir * 0.45); c.o.rotation.y = dir > 0 ? 0 : Math.PI; } else {
        const x = c.lane === 1 ? -HX : HX;
        c.o.position.set(x - dir * 0.45, -0.13, u); c.o.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      c.shade.position.copy(c.o.position);
    }
  }
}
