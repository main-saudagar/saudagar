import * as THREE from 'three';

const ramp = new THREE.DataTexture(new Uint8Array([105, 178, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

/** Material toon semua model; alpha warna vertex = 1 - nyala. Setiap jenis mesh memakai materialnya sendiri:
 *  bila mesh biasa dan InstancedMesh berbagi satu material, Three.js menyiapkannya ulang tiap berganti, ratusan kali per frame. */
type Kind = 'biasa' | 'diam' | 'salinan' | 'berwarna';
const toons = new Map<Kind, THREE.MeshToonMaterial>();
function toon(kind: Kind): THREE.MeshToonMaterial {
  let m = toons.get(kind);
  if (!m) { m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }); m.onBeforeCompile = glow; toons.set(kind, m); }
  return m;
}
const glow: THREE.Material['onBeforeCompile'] = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `
    #include <emissivemap_fragment>
    #ifdef USE_COLOR_ALPHA
      totalEmissiveRadiance += vColor.rgb * (1.0 - vColor.a);
    #endif`);
};

export const INK = 0x12243a;
const outlines = new Map<string, THREE.ShaderMaterial>();
function outlineMaterial(width: number, copies: boolean): THREE.ShaderMaterial {
  const key = `${width}${copies}`;
  let m = outlines.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { width: { value: width }, ink: { value: new THREE.Color(INK) } },
      vertexShader: `
        attribute vec3 smoothNormal; uniform float width;
        void main() {
          vec4 p = vec4(position, 1.0); vec3 n = smoothNormal;
          #ifdef USE_INSTANCING
            p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
          #endif
          vec4 mv = modelViewMatrix * p;
          vec3 vn = normalize(mat3(modelViewMatrix) * n);
          mv.xyz += vn * width * clamp(-mv.z / 26.0, 0.35, 1.3);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: 'uniform vec3 ink; void main() { gl_FragColor = vec4(ink, 1.0); \n#include <colorspace_fragment>\n }',
    });
    outlines.set(key, m);
  }
  return m;
}

/** Normal rata-rata per posisi supaya garis tepi tidak pecah di sudut tajam. */
export function addSmoothNormals(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.attributes.smoothNormal) return g;
  const pos = g.attributes.position!;
  const nor = g.attributes.normal!;
  const sum = new Map<string, THREE.Vector3>();
  const keys: string[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1e3)},${Math.round(pos.getY(i) * 1e3)},${Math.round(pos.getZ(i) * 1e3)}`;
    keys.push(k);
    v.fromBufferAttribute(nor, i);
    const s = sum.get(k);
    if (s) s.add(v); else sum.set(k, v.clone());
  }
  const out = new Float32Array(pos.count * 3);
  keys.forEach((k, i) => sum.get(k)!.clone().normalize().toArray(out, i * 3));
  g.setAttribute('smoothNormal', new THREE.BufferAttribute(out, 3));
  return g;
}

/** Terapkan gaya toon + garis tepi ke seluruh hierarki model. */
export function stylize(root: THREE.Object3D, width = 0.035, shadow = true): THREE.Object3D {
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.outline) meshes.push(o); });
  for (const m of meshes) {
    m.material = toon(shadow ? 'biasa' : 'diam');
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    if (width > 0) {
      const line = new THREE.Mesh(addSmoothNormals(m.geometry), outlineMaterial(width, false));
      line.userData.outline = true;
      m.add(line);
    }
  }
  return root;
}

/** Beri satu warna ke geometri polos supaya bisa memakai material toon. */
export function toonColor(g: THREE.BufferGeometry, color: string, glow = 0): THREE.BufferGeometry {
  const c = new THREE.Color(color); const n = g.attributes.position!.count; const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, 1 - glow], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(a, 4)); return g;
}

/** Banyak salinan satu geometri dalam dua draw call (isi + garis tepi). */
export function instanced(g: THREE.BufferGeometry, matrices: THREE.Matrix4[], width = 0.035, tints?: THREE.Color[]): THREE.Group {
  const group = new THREE.Group();
  if (!matrices.length) return group;
  const body = new THREE.InstancedMesh(g, toon(tints ? 'berwarna' : 'salinan'), matrices.length);
  body.castShadow = body.receiveShadow = true;
  const list: THREE.InstancedMesh[] = [body];
  if (width > 0) list.push(new THREE.InstancedMesh(addSmoothNormals(g), outlineMaterial(width, true), matrices.length));
  for (const m of list) {
    matrices.forEach((mat, i) => m.setMatrixAt(i, mat));
    m.computeBoundingSphere();
    group.add(m);
  }
  tints?.forEach((c, i) => body.setColorAt(i, c));
  return group;
}
