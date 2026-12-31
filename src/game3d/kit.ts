/** Perakit model berwarna-per-vertex. Dipakai skrip pembuat GLB dan bentuk sederhana saat runtime. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Place {
  p?: [number, number, number];
  r?: [number, number, number];
  s?: number | [number, number, number];
}

export class Kit {
  private parts: THREE.BufferGeometry[] = [];

  /** glow 0..1: seberapa menyala bagian ini tanpa cahaya. */
  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, at: Place = {}, glow = 0): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const s = typeof at.s === 'number' ? [at.s, at.s, at.s] as const : at.s ?? [1, 1, 1] as const;
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...(at.p ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(at.r ?? [0, 0, 0]))),
      new THREE.Vector3(...s),
    ));
    const c = new THREE.Color(color);
    const n = g.attributes.position!.count;
    const arr = new Uint8Array(n * 4);
    const rgba = [c.r, c.g, c.b, 1 - glow].map((v) => Math.round(v * 255));
    for (let i = 0; i < n; i++) arr.set(rgba, i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 4, true));
    this.parts.push(g);
    return this;
  }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, at?: Place, round = 0.06, glow = 0): this {
    if (round <= 0.015) return this.add(new THREE.BoxGeometry(w, h, d), color, at, glow);
    const r = Math.min(round, w / 2.01, h / 2.01, d / 2.01);
    return this.add(new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 0.7 ? 2 : 1, r), color, at, glow);
  }
  ball(r: number, color: THREE.ColorRepresentation, at?: Place, glow = 0, seg = 20): this {
    return this.add(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), color, at, glow);
  }
  cyl(top: number, bottom: number, h: number, color: THREE.ColorRepresentation, at?: Place, seg = 20, glow = 0): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), color, at, glow);
  }
  capsule(r: number, len: number, color: THREE.ColorRepresentation, at?: Place): this {
    return this.add(new THREE.CapsuleGeometry(r, len, 6, 14), color, at);
  }
  torus(r: number, tube: number, color: THREE.ColorRepresentation, at?: Place, arc = Math.PI * 2, glow = 0, seg = 28): this {
    return this.add(new THREE.TorusGeometry(r, tube, 8, seg, arc), color, at, glow);
  }
  /** Profil diputar: daftar [radius, tinggi]. Diurutkan dari bawah ke atas supaya sisi luarnya yang terlihat. */
  lathe(profile: [number, number][], color: THREE.ColorRepresentation, at?: Place, seg = 24): this {
    const up = profile[0]![1] > profile.at(-1)![1] ? [...profile].reverse() : profile;
    return this.add(new THREE.LatheGeometry(up.map(([x, y]) => new THREE.Vector2(x, y)), seg), color, at);
  }
  /** Bentuk 2D (x,y) diberi tebal sepanjang z, berpusat di z=0. */
  slab(points: [number, number][], depth: number, color: THREE.ColorRepresentation, at?: Place, bevel = 0.02, glow = 0): this {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), {
      depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6,
    });
    g.translate(0, 0, -depth / 2);
    return this.add(g, color, at, glow);
  }
  tube(points: [number, number, number][], radius: number, color: THREE.ColorRepresentation, at?: Place, closed = false, glow = 0): this {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
    return this.add(new THREE.TubeGeometry(curve, points.length * 6, radius, 8, closed), color, at, glow);
  }
  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts);
    if (!g) throw new Error('Gagal menggabungkan geometri');
    return mergeVertices(g, 1e-4);
  }
  mesh(name = ''): THREE.Mesh {
    const m = new THREE.Mesh(this.build(), new THREE.MeshStandardMaterial({ vertexColors: true }));
    m.name = name;
    return m;
  }
}
