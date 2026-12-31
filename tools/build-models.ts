/** `npm run models`: membuat semua GLB dan manifest.json. Berkas pengganti buatan sendiri tidak ditimpa. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { CHARACTERS } from './models/characters';
import { PROPS } from './models/props';

class NodeFileReader {
  result: ArrayBuffer | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(b: Blob): void { void b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); }
}
Object.assign(globalThis, { FileReader: NodeFileReader });

interface Entry { id: string; file: string; scale: number; rotation: [number, number, number]; license: string; source: string }
const dir = 'public/assets/models';
const manifestPath = 'public/assets/manifest.json';
const SOURCE = 'tools/build-models.ts';
mkdirSync(dir, { recursive: true });
const old: Entry[] = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).models : [];
const models: Entry[] = [];
let bytes = 0;
for (const [id, make] of Object.entries({ ...CHARACTERS, ...PROPS })) {
  const prev = old.find((e) => e.id === id);
  if (prev && prev.source !== SOURCE) { models.push(prev); continue; }
  const hidden: THREE.Object3D[] = [];
  const obj = make();
  obj.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  const out = (await new GLTFExporter().parseAsync(obj, { binary: true })) as ArrayBuffer;
  bytes += out.byteLength;
  writeFileSync(`${dir}/${id}.glb`, new Uint8Array(out));
  models.push({ id, file: `models/${id}.glb`, scale: 1, rotation: [0, 0, 0], license: 'Milik proyek', source: SOURCE });
}
writeFileSync(manifestPath, JSON.stringify({ models }, null, 2) + '\n');
console.log(`${models.length} model, ${(bytes / 1e6).toFixed(1)} MB`);
