/** Laut, peta dunia timbul, pin kota, rute penerbangan, dan landmark wilayah. */
import * as THREE from 'three';
import { BOARD } from '../engine/board';
import type { GroupId } from '../engine/types';
import { model } from './assets';
import { COASTS } from './coasts';
import { Kit } from './kit';
import { D, CORNER, W } from './layout';
import { instanced, stylize } from './toon';

const SEA = { w: W - CORNER * 2 + 0.1, d: D - CORNER * 2 - 1.5, z: -0.78 };
/** Proyeksi Miller, diregangkan sedikit ke selatan-utara agar mengisi papan. */
const miller = (lat: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180));
const X = (lon: number) => lon * 0.0488;
const Z = (lat: number) => SEA.z + 0.25 - (miller(lat) - 0.33) * 3.5;

type LonLat = readonly [number, number];
const SITES: Record<string, { at: LonLat; s: number }> = {
  afrika: { at: [24, 19], s: 0.95 }, amsel: { at: [-56, -11], s: 0.95 }, asean: { at: [109, 0], s: 0.85 }, asiabarat: { at: [73, 27], s: 0.85 },
  oseania: { at: [134, -25], s: 0.95 }, astim: { at: [108, 41], s: 0.95 }, eropa: { at: [14, 53], s: 0.9 }, amut: { at: [-99, 42], s: 1 },
};
/** Letak asli setiap kota di papan. */
const CITIES: Record<number, LonLat> = {
  1: [36.8, -1.3], 3: [31.2, 30], 6: [-77, -12], 8: [-58.4, -34.6], 9: [-43.2, -22.9], 11: [100.5, 13.8], 13: [101.7, 3.1], 14: [106.8, -6.2],
  16: [29, 41], 18: [77.2, 28.6], 19: [55.3, 25.2], 21: [174.8, -36.8], 23: [145, -37.8], 24: [151.2, -33.9], 26: [116.4, 39.9], 27: [127, 37.6],
  29: [139.7, 35.7], 31: [12.5, 41.9], 32: [-0.1, 51.5], 34: [2.4, 48.9], 37: [-118.2, 34], 39: [-74, 40.7],
};
const ROUTES: [number, number][] = [[39, 32], [37, 39], [9, 3], [3, 19], [19, 14], [14, 24], [26, 29], [6, 9], [32, 16], [16, 18]];

export interface Landmark { group: GroupId; object: THREE.Object3D; position: THREE.Vector3; setOwner(color: string | null): void }
export type Landmarks = Record<string, Landmark>;
export interface WorldMap { group: THREE.Group; landmarks: Landmarks; setPin(tile: number, color: string | null): void }

const lin = (hex: string) => new THREE.Color(hex);
export const sea = new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, shore: { value: null }, deep: { value: lin('#0c74a6') }, mid: { value: lin('#128fbe') }, foam: { value: lin('#7fe0e6') }, wave: { value: lin('#c9f4f7') } },
  vertexShader: 'varying vec2 p; varying vec2 u; void main(){ p = position.xy; u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    varying vec2 p; varying vec2 u; uniform float t; uniform sampler2D shore; uniform vec3 deep, mid, foam, wave;
    float h(vec2 i){ return fract(sin(dot(i, vec2(41.3, 289.1))) * 43758.5); }
    void main(){
      float band = sin(p.x*0.9 + sin(p.y*1.3 + t*0.35)*1.2 + t*0.25) * sin(p.y*1.1 - t*0.2);
      vec3 c = mix(deep, mid, smoothstep(-0.35, 0.45, band));
      float near = texture2D(shore, u + vec2(sin(p.y*3.0 + t), cos(p.x*3.0 + t)) * 0.0016).r;
      c = mix(c, foam, near * 0.62);
      vec2 g = vec2(p.x*0.8, p.y*1.7 + sin(p.x*2.0 + t)*0.12); vec2 i = floor(g); vec2 f = fract(g) - 0.5;
      float r = h(i); float life = sin(t*0.7 + r*40.0);
      float w = step(0.72, r) * smoothstep(0.05, 0.025, abs(f.y - 0.12*cos(f.x*9.0))) * smoothstep(0.36, 0.3, abs(f.x)) * smoothstep(0.1, 0.8, life);
      gl_FragColor = vec4(mix(c, wave, w * 0.7), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Perairan dangkal di sekeliling pantai, bertingkat seperti peta laut. */
function shoreTexture(isles: THREE.Vector3[][]): THREE.CanvasTexture {
  const k = 72; const cv = document.createElement('canvas'); cv.width = Math.round(SEA.w * k); cv.height = Math.round(SEA.d * k);
  const c = cv.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.lineJoin = 'round';
  c.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2 - SEA.z * k);
  for (const [w, tone] of [[1.0, '#2c2c2c'], [0.62, '#666'], [0.32, '#b8b8b8']] as const) {
    c.strokeStyle = c.fillStyle = tone; c.lineWidth = w;
    for (const pts of isles) { c.beginPath(); for (const p of pts) c.lineTo(p.x, p.z); c.closePath(); c.fill(); c.stroke(); }
  }
  return new THREE.CanvasTexture(cv);
}

export function buildMap(): WorldMap {
  const group = new THREE.Group();
  const isles = COASTS.map((isle) => new THREE.CatmullRomCurve3(isle.map(([a, b]) => new THREE.Vector3(X(a), 0, Z(b))), true, 'catmullrom', 0.35));
  const rings = isles.map((c) => c.getPoints(c.points.length * 2).slice(0, -1));
  sea.uniforms.shore!.value = shoreTexture(rings);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(SEA.w, SEA.d), sea);
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.2, SEA.z); group.add(water);

  const land = new Kit();
  isles.forEach((curve, i) => {
    // Shape memakai y ke atas; diputar -90° sehingga y = -z.
    const shape = new THREE.Shape(rings[i]!.map((p) => new THREE.Vector2(p.x, -p.z)));
    land.add(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }), '#6cc24a', { p: [0, 0.2, 0], r: [-Math.PI / 2, 0, 0] });
    land.add(new THREE.TubeGeometry(curve, curve.points.length * 2, 0.045, 5, true), '#fff0b5', { p: [0, 0.305, 0] }, 0.6);
  });
  group.add(stylize(land.mesh('benua'), 0, true));

  // Rute penerbangan melengkung di atas laut.
  const dots: THREE.Vector3[] = [];
  for (const [a, b] of ROUTES) {
    const [p, q] = [a, b].map((t) => new THREE.Vector3(X(CITIES[t]![0]), 0.36, Z(CITIES[t]![1]))) as [THREE.Vector3, THREE.Vector3];
    const top = p.clone().lerp(q, 0.5).add(new THREE.Vector3(0, 0.25 + p.distanceTo(q) * 0.28, -p.distanceTo(q) * 0.12));
    const arc = new THREE.QuadraticBezierCurve3(p, top, q); dots.push(...arc.getSpacedPoints(Math.round(arc.getLength() / 0.2)));
  }
  const dash = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), dots.length);
  dots.forEach((p, i) => dash.setMatrixAt(i, new THREE.Matrix4().setPosition(p))); group.add(dash);

  // Mawar angin di Pasifik selatan.
  const rose = new Kit();
  for (let i = 0; i < 8; i++) rose.slab([[-0.09, 0], [0.09, 0], [0, i % 2 ? 0.42 : 0.72]], 0.02, i % 2 ? '#ffffff' : '#ffcf3f', { r: [-Math.PI / 2, 0, (i / 8) * Math.PI * 2] }, 0, 0.5);
  rose.torus(0.46, 0.025, '#ffcf3f', { r: [Math.PI / 2, 0, 0] }, Math.PI * 2, 0.5);
  const roseMesh = stylize(rose.mesh('mawar'), 0, false); roseMesh.position.set(-7.4, 0.23, 2.7); group.add(roseMesh);

  // Pin kota: putih selama dijual, berwarna pemilik setelah dibeli.
  const pin = new Kit(); pin.add(new THREE.ConeGeometry(0.075, 0.24, 10), '#ffffff', { p: [0, 0.12, 0], r: [Math.PI, 0, 0] }, 0.2); pin.ball(0.105, '#ffffff', { p: [0, 0.29, 0] }, 0.2, 12);
  const ids = BOARD.filter((t) => t.kind === 'city').map((t) => t.id);
  const white = new THREE.Color('#ffffff');
  const pins = instanced(pin.build(), ids.map((id) => new THREE.Matrix4().setPosition(X(CITIES[id]![0]), 0.31, Z(CITIES[id]![1]))), 0.022, ids.map(() => white));
  group.add(pins); const heads = pins.children[0] as THREE.InstancedMesh;

  const landmarks: Landmarks = {};
  for (const [id, site] of Object.entries(SITES)) {
    const holder = new THREE.Group();
    const object = model(`landmark_${id}`, 0.028);
    const size = 0.8 * site.s;
    holder.position.set(X(site.at[0]), 0.32, Z(site.at[1]));
    holder.scale.setScalar(size); object.rotation.x = -0.2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.04, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    holder.add(object, ring); group.add(holder);
    landmarks[id] = {
      group: id as GroupId, object: holder, position: holder.position,
      setOwner(color) { ring.material.opacity = color ? 0.95 : 0; if (color) ring.material.color.set(color); holder.scale.setScalar(size * (color ? 1.3 : 1)); },
    };
  }
  return { group, landmarks, setPin(tile, color) { const i = ids.indexOf(tile); if (i < 0) return; heads.setColorAt(i, color ? new THREE.Color(color) : white); heads.instanceColor!.needsUpdate = true; } };
}
