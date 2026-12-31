import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stylize } from './toon';

interface Entry { id: string; file: string; scale: number; rotation: [number, number, number] }
const models = new Map<string, THREE.Object3D>();
const geometries = new Map<string, THREE.BufferGeometry>();

export async function loadAssets(progress: (ratio: number) => void): Promise<void> {
  const base = `${import.meta.env.BASE_URL}assets/`;
  const { models: list } = (await (await fetch(`${base}manifest.json`)).json()) as { models: Entry[] };
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(list.map(async (e) => {
    const { scene } = await loader.loadAsync(base + e.file);
    const holder = new THREE.Group();
    scene.scale.multiplyScalar(e.scale);
    scene.rotation.set(...e.rotation);
    holder.add(scene);
    scene.traverse((o) => { if (o instanceof THREE.Mesh) ensureColor(o); });
    models.set(e.id, holder);
    progress(++done / list.length);
  }));
}
/** Model luar tanpa warna vertex memakai warna materialnya. */
function ensureColor(m: THREE.Mesh): void {
  const g = m.geometry as THREE.BufferGeometry;
  if (g.attributes.color) return;
  const c = (m.material as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1);
  const n = g.attributes.position!.count;
  const arr = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b, 1], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 4));
}
function source(id: string): THREE.Object3D {
  const m = models.get(id);
  if (!m) throw new Error(`Model ${id} tidak ada di manifest`);
  return m;
}
export function model(id: string, outline = 0.035): THREE.Object3D {
  return stylize(source(id).clone(true), outline);
}
/** Satu geometri gabungan, untuk instancing. */
export function geometry(id: string): THREE.BufferGeometry {
  let g = geometries.get(id);
  if (!g) {
    const root = source(id);
    root.updateMatrixWorld(true);
    const parts: THREE.BufferGeometry[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const c = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
      for (const n of Object.keys(c.attributes)) if (!['position', 'normal', 'color'].includes(n)) c.deleteAttribute(n);
      parts.push(c);
    });
    g = parts.length === 1 ? parts[0]! : mergeGeometries(parts)!;
    geometries.set(id, g);
  }
  return g;
}
