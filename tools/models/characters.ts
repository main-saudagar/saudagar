/** Delapan tokoh di atas satu rig: root > hips > torso > head/armL/armR, dan legL/legR. Menghadap +z. */
import * as THREE from 'three';
import { Kit } from '../../src/game3d/kit';

interface Look {
  skin: string; top: string; sleeve: string; pants: string; shoes: string;
  head(k: Kit): void; torso(k: Kit): void;
  armR?(k: Kit): void; legs?(k: Kit): void;
  wide?: number; lash?: boolean;
}
const INK = '#23132f';
const cap = (from: number) => new THREE.SphereGeometry(0.665, 26, 18, 0, Math.PI * 2, 0, from);

function face(head: THREE.Object3D, look: Look): void {
  const node = (name: string, on: boolean, draw: (k: Kit) => void) => {
    const k = new Kit(); draw(k);
    const m = k.mesh(name); m.visible = on; m.scale.setScalar(1);
    head.add(m);
  };
  const both = (f: (x: number, side: number) => void) => { f(-0.215, -1); f(0.215, 1); };
  const z = 0.575;
  const brows = (k: Kit, tilt: number, y: number) => both((x, d) => k.capsule(0.022, 0.13, INK, { p: [x * 1.06, y, z + 0.0], r: [0, 0, Math.PI / 2 + d * tilt] }));
  node('eyes_open', true, (k) => {
    both((x, d) => {
      k.ball(0.1, INK, { p: [x, 0.52, z], s: [0.72, 1.08, 0.3] });
      k.ball(0.034, '#ffffff', { p: [x + 0.022, 0.565, z + 0.03], s: [1, 1, 0.4] }, 0.8);
      if (look.lash) for (const a of [0.2, 0.75]) k.capsule(0.013, 0.05, INK, { p: [x + d * 0.09, 0.57 + a * 0.045, z - 0.015], r: [0, 0, d * -(1.4 - a)] });
    });
    brows(k, -0.1, 0.71);
  });
  node('eyes_happy', false, (k) => {
    both((x) => k.torus(0.075, 0.021, INK, { p: [x, 0.49, z + 0.005], r: [-0.05, 0, 0] }, Math.PI));
    brows(k, -0.1, 0.72);
  });
  node('eyes_wide', false, (k) => {
    both((x) => {
      k.ball(0.145, INK, { p: [x, 0.53, z - 0.03], s: [1, 1.12, 0.32] });
      k.ball(0.13, '#ffffff', { p: [x, 0.53, z - 0.005], s: [1, 1.12, 0.32] }, 0.7);
      k.ball(0.04, INK, { p: [x, 0.52, z + 0.04], s: [1, 1.1, 0.3] });
    });
    brows(k, -0.22, 0.79);
  });
  node('eyes_sad', false, (k) => {
    both((x) => k.torus(0.07, 0.02, INK, { p: [x, 0.54, z + 0.005], r: [0.05, 0, Math.PI] }, Math.PI));
    brows(k, -0.42, 0.69);
  });
  node('mouth_smile', true, (k) => k.torus(0.095, 0.02, '#6d2530', { p: [0, 0.35, z + 0.03], r: [0.12, 0, Math.PI + 0.35] }, Math.PI - 0.7));
  node('mouth_open', false, (k) => {
    k.ball(0.1, '#6d1f30', { p: [0, 0.3, z - 0.005], s: [1, 0.95, 0.35] });
    k.ball(0.06, '#ff7d86', { p: [0, 0.262, z + 0.018], s: [1, 0.6, 0.3] });
  });
  node('mouth_sad', false, (k) => k.torus(0.075, 0.02, '#6d2530', { p: [0, 0.27, z + 0.025], r: [0.12, 0, 0.35] }, Math.PI - 0.7));
}

function build(look: Look): THREE.Object3D {
  const w = look.wide ?? 1;
  const root = new THREE.Group(); root.name = 'root';
  const pivot = (name: string, parent: THREE.Object3D, p: [number, number, number], draw: (k: Kit) => void) => {
    const g = new THREE.Group(); g.name = name; g.position.set(...p);
    const k = new Kit(); draw(k); g.add(k.mesh(`${name}_mesh`)); parent.add(g); return g;
  };
  const hips = pivot('hips', root, [0, 0.4, 0], (k) => k.ball(0.27, look.pants, { p: [0, 0.04, 0], s: [w, 0.72, 0.85] }));
  const torso = pivot('torso', hips, [0, 0.06, 0], (k) => {
    k.lathe([[0, 0], [0.27, 0.01], [0.315, 0.1], [0.3, 0.27], [0.24, 0.44], [0.15, 0.54], [0, 0.57]], look.top, { s: [w, 1, 0.84] });
    k.cyl(0.12, 0.13, 0.14, look.skin, { p: [0, 0.57, 0] });
    look.torso(k);
  });
  const head = pivot('head', torso, [0, 0.56, 0], (k) => {
    k.lathe([[0, 0], [0.26, 0.02], [0.46, 0.13], [0.585, 0.33], [0.615, 0.55], [0.56, 0.82], [0.4, 1.03], [0.2, 1.12], [0, 1.14]], look.skin, { s: [1, 1, 0.95] }, 30);
    for (const d of [-1, 1]) {
      k.ball(0.115, look.skin, { p: [d * 0.62, 0.46, 0], s: [0.55, 1, 0.8] });
      k.ball(0.095, '#f4716c', { p: [d * 0.37, 0.37, 0.468], s: [1, 0.62, 0.22], r: [0, d * 0.6, 0] });
    }
    k.ball(0.052, new THREE.Color(look.skin).multiplyScalar(0.82), { p: [0, 0.435, 0.6], s: [1.15, 0.85, 0.8] });
    look.head(k);
  });
  face(head, look);
  for (const [name, d] of [['armL', -1], ['armR', 1]] as const) {
    pivot(name, torso, [d * 0.25 * w, 0.44, 0], (k) => {
      k.capsule(0.095, 0.16, look.sleeve, { p: [d * 0.09, -0.12, 0], r: [0, 0, d * 0.62] });
      k.ball(0.105, look.skin, { p: [d * 0.2, -0.275, 0.01] });
      k.ball(0.045, look.skin, { p: [d * 0.13, -0.27, 0.085] });
      if (d === 1) look.armR?.(k);
    });
    pivot(name === 'armL' ? 'legL' : 'legR', hips, [d * 0.135 * w, 0.0, 0], (k) => {
      k.cyl(0.125, 0.115, 0.3, look.pants, { p: [0, -0.15, 0] });
      k.ball(0.15, look.shoes, { p: [0, -0.32, 0.05], s: [0.9, 0.55, 1.25] });
      look.legs?.(k);
    });
  }
  return root;
}

const sideburns = (k: Kit, color: string) => [-1, 1].forEach((d) => k.capsule(0.075, 0.2, color, { p: [d * 0.57, 0.52, 0.16], r: [0.1, 0, d * -0.06] }));

const ratna: Look = {
  skin: '#e8a673', top: '#f6b82e', sleeve: '#f6b82e', pants: '#8c3b2a', shoes: '#5a2417', lash: true,
  head(k) {
    const hair = '#3b1d1c';
    const shine = '#6d3a30';
    k.add(cap(1.72), hair, { p: [0, 0.56, -0.05], r: [-0.62, 0, 0] });
    // Poni belah samping, tiga helai tebal.
    k.ball(0.3, hair, { p: [-0.3, 0.93, 0.36], s: [1.05, 0.5, 0.62], r: [0.55, -0.35, 0.62] });
    k.ball(0.3, hair, { p: [0.2, 0.97, 0.39], s: [1.28, 0.46, 0.58], r: [0.5, 0.25, -0.4] });
    k.ball(0.17, hair, { p: [0.5, 0.76, 0.3], s: [0.6, 1.25, 0.6], r: [0.2, 0.4, 0.2] });
    sideburns(k, hair);
    // Sanggul besar berlapis dengan tusuk konde emas.
    k.ball(0.4, hair, { p: [0, 1.36, -0.16], s: [1.1, 0.86, 1] });
    k.torus(0.31, 0.085, shine, { p: [0, 1.14, -0.13], r: [Math.PI / 2 - 0.2, 0, 0] });
    k.torus(0.22, 0.05, shine, { p: [0, 1.52, -0.12], r: [Math.PI / 2 - 0.15, 0, 0] });
    k.capsule(0.03, 0.98, '#f5be3b', { p: [0.02, 1.38, -0.02], r: [0, 0, 1.18] });
    k.ball(0.085, '#e0304a', { p: [0.52, 1.6, -0.02] });
    k.ball(0.05, '#f5be3b', { p: [0.61, 1.64, -0.02] });
    // Melati di sisi sanggul.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.ball(0.062, '#fff8ea', { p: [-0.4 + Math.cos(a) * 0.085, 1.16 + Math.sin(a) * 0.085, 0.14], s: [1, 1, 0.6] });
    }
    k.ball(0.045, '#f5be3b', { p: [-0.4, 1.16, 0.18] });
    for (const d of [-1, 1]) k.torus(0.06, 0.02, '#f5be3b', { p: [d * 0.66, 0.29, 0.03], r: [0, 0.5, 0] });
  },
  torso(k) {
    const apron = '#7a4128';
    const trim = '#f7dfb0';
    // Celemek: dada, rok, tali, saku, dan biji kopi.
    k.box(0.36, 0.3, 0.07, apron, { p: [0, 0.32, 0.235], r: [-0.18, 0, 0] }, 0.05);
    k.lathe([[0.3, -0.24], [0.355, -0.22], [0.34, 0.0], [0.325, 0.13], [0.3, 0.14]], apron, { s: [1, 1, 0.88] });
    k.torus(0.325, 0.03, trim, { p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.87, 1] });
    k.torus(0.352, 0.02, trim, { p: [0, -0.2, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.88, 1] });
    for (const d of [-1, 1]) k.tube([[d * 0.15, 0.44, 0.22], [d * 0.18, 0.53, 0.08], [d * 0.14, 0.52, -0.12]], 0.028, trim);
    k.box(0.24, 0.13, 0.05, trim, { p: [0, -0.03, 0.302], r: [0.05, 0, 0] }, 0.03);
    k.ball(0.06, '#3b1d1c', { p: [0, 0.33, 0.28], s: [0.75, 1.05, 0.4], r: [0, 0, -0.5] });
    k.capsule(0.009, 0.075, trim, { p: [0, 0.33, 0.306], r: [0, 0, -0.5] });
    // Teko lurik di punggung.
    const pot = '#2f9c8a';
    const at = (x: number, y: number, z: number): [number, number, number] => [x, y + 0.02, z - 0.46];
    k.lathe([[0, 0], [0.22, 0], [0.29, 0.1], [0.28, 0.27], [0.19, 0.4], [0.17, 0.43], [0, 0.43]], pot, { p: at(0, 0, 0) });
    k.lathe([[0.19, 0], [0.17, 0.05], [0.08, 0.1], [0, 0.11]], '#f5be3b', { p: at(0, 0.42, 0) });
    k.ball(0.05, '#e0304a', { p: at(0, 0.57, 0) });
    k.tube([[0.24, 0.12, -0.46], [0.4, 0.2, -0.46], [0.42, 0.36, -0.46], [0.52, 0.45, -0.46]], 0.055, pot);
    k.tube([[-0.24, 0.36, -0.46], [-0.44, 0.36, -0.46], [-0.44, 0.12, -0.46], [-0.26, 0.1, -0.46]], 0.035, '#f5be3b');
    for (let i = 0; i < 14; i++) k.ball(0.026, '#d8fff2', { p: at(Math.sin(i * 2.4) * 0.275, 0.07 + (i % 5) * 0.05, Math.cos(i * 2.4) * 0.275), s: [1, 1, 1] });
  },
};
// Lengan mengembang untuk Ratna: ditambah lewat armR/armL yang sama.
const puff = (k: Kit, d: number, color: string) => k.ball(0.15, color, { p: [d * 0.05, -0.05, 0] });

const togar: Look = {
  skin: '#c98552', top: '#2b62d9', sleeve: '#2b62d9', pants: '#f2efe6', shoes: '#22243d', wide: 1.4,
  head(k) {
    const beard = '#1c1a24';
    k.add(cap(1.5), beard, { p: [0, 0.55, -0.06], r: [-0.55, 0, 0] });
    k.ball(0.5, beard, { p: [0, 0.16, 0.2], s: [1.04, 0.58, 0.78] });
    for (const d of [-1, 1]) { k.ball(0.17, beard, { p: [d * 0.5, 0.3, 0.22], s: [0.62, 1.1, 0.8] }); k.capsule(0.045, 0.12, beard, { p: [d * 0.1, 0.375, 0.6], r: [0, 0, d * 1.25] }); }
    k.cyl(0.6, 0.52, 0.2, '#f7f7fb', { p: [0, 1.02, 0] }, 28);
    k.ball(0.62, '#ffffff', { p: [0, 1.12, 0], s: [1.08, 0.36, 1.08] });
    k.cyl(0.535, 0.545, 0.12, '#1b2c6b', { p: [0, 0.93, 0] }, 28);
    k.ball(0.32, '#1b2c6b', { p: [0, 0.89, 0.44], s: [1.25, 0.2, 0.8] });
    k.ball(0.09, '#f5be3b', { p: [0, 1.02, 0.56], s: [1, 1, 0.5] });
  },
  torso(k) {
    k.box(0.05, 0.4, 0.04, '#ffffff', { p: [0, 0.26, 0.26], r: [-0.12, 0, 0] });
    for (const d of [-1, 1]) for (const y of [0.12, 0.26]) k.ball(0.032, '#f5be3b', { p: [d * 0.13, y, 0.265] });
    k.torus(0.43, 0.035, '#1c1a24', { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.62, 1] });
  },
};
const sekar: Look = {
  skin: '#f0b98a', top: '#f58a2c', sleeve: '#ffffff', pants: '#35507e', shoes: '#8b4a22', lash: true,
  head(k) {
    const hair = '#57301f';
    k.add(cap(1.7), hair, { p: [0, 0.55, -0.05], r: [-0.55, 0, 0] });
    k.ball(0.3, hair, { p: [0, 0.2, -0.55], s: [0.8, 1.4, 0.7] });
    sideburns(k, hair);
    k.add(new THREE.SphereGeometry(0.66, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), '#ffcf33', { p: [0, 0.8, 0], s: [1, 0.82, 1] });
    k.cyl(0.74, 0.74, 0.06, '#ffcf33', { p: [0, 0.81, 0.05] }, 30);
    k.box(0.16, 0.1, 1.1, '#ffe27a', { p: [0, 1.29, 0] });
  },
  torso(k) {
    for (const d of [-1, 1]) k.box(0.07, 0.42, 0.04, '#fff27a', { p: [d * 0.14, 0.26, 0.25], r: [-0.14, 0, 0] });
    for (const x of [-0.12, 0.03]) { k.cyl(0.07, 0.07, 0.95, '#8fc7ff', { p: [x, 0.36, -0.34], r: [0, 0, 0.5 + x] }); k.cyl(0.075, 0.075, 0.08, '#ffffff', { p: [x, 0.36, -0.34], r: [0, 0, 0.5 + x] }); }
  },
};
const wayan: Look = {
  skin: '#b9774a', top: '#35a853', sleeve: '#b9774a', pants: '#3b2a56', shoes: '#6b4023',
  head(k) {
    k.add(cap(1.62), '#241a22', { p: [0, 0.55, -0.06], r: [-0.6, 0, 0] });
    k.torus(0.56, 0.12, '#f7f2df', { p: [0, 0.86, 0], r: [Math.PI / 2 - 0.12, 0, 0] });
    k.add(new THREE.ConeGeometry(0.2, 0.5, 14), '#f7f2df', { p: [0.08, 1.12, 0.5], r: [0.15, 0, -0.25] });
    k.ball(0.09, '#f5be3b', { p: [0.04, 0.9, 0.66] });
    k.ball(0.07, '#e0304a', { p: [-0.56, 0.78, 0.2] });
  },
  torso(k) { k.box(0.44, 0.5, 0.06, '#8a5630', { p: [0, 0.16, 0.27], r: [-0.05, 0, 0] }, 0.05); },
  armR(k) {
    k.cyl(0.06, 0.06, 0.55, '#a8713d', { p: [0.24, -0.25, 0.1] });
    k.box(0.2, 0.55, 0.07, '#cfd8e6', { p: [0.24, 0.26, 0.1] }, 0.03);
  },
};
const mince: Look = {
  skin: '#8a5534', top: '#17b3a6', sleeve: '#17b3a6', pants: '#0e5f6e', shoes: '#ffb22e', lash: true,
  head(k) {
    const hair = '#1d1420';
    k.add(cap(1.75), hair, { p: [0, 0.55, -0.05], r: [-0.6, 0, 0] });
    for (let i = 0; i < 16; i++) { const a = i * 2.4; const r = 0.62; k.ball(0.2, hair, { p: [Math.sin(a) * r * 0.95, 0.75 + (i % 4) * 0.13, Math.cos(a) * r * 0.6 - 0.22] }); }
    k.box(0.72, 0.3, 0.18, '#ffb22e', { p: [0, 0.99, 0.5], r: [-0.45, 0, 0] }, 0.1);
    k.box(0.58, 0.18, 0.1, '#9be8ff', { p: [0, 1.0, 0.57], r: [-0.45, 0, 0] }, 0.05, 0.3);
    k.tube([[0.55, 0.4, 0.2], [0.75, 0.6, 0.1], [0.74, 1.2, 0]], 0.05, '#e0304a');
  },
  torso(k) {
    k.box(0.06, 0.44, 0.04, '#ffb22e', { p: [0, 0.26, 0.255], r: [-0.12, 0, 0] });
    k.capsule(0.15, 0.36, '#ffcf33', { p: [0, 0.24, -0.36] });
  },
  legs(k) { k.box(0.26, 0.05, 0.42, '#ffb22e', { p: [0, -0.36, 0.26] }, 0.025); },
};
const ujang: Look = {
  skin: '#dc9b67', top: '#e0304a', sleeve: '#e0304a', pants: '#2a2338', shoes: '#f4f4f4',
  head(k) {
    k.add(cap(1.78), '#e0304a', { p: [0, 0.55, -0.04], r: [-0.62, 0, 0], s: 1.08 });
    k.box(0.16, 0.06, 1.15, '#ffffff', { p: [0, 1.24, -0.18], r: [0.18, 0, 0] });
    k.torus(0.6, 0.045, '#ffffff', { p: [0, 0.93, 0.12], r: [Math.PI / 2 - 0.62, 0, 0] });
    k.box(0.86, 0.22, 0.13, '#2a2338', { p: [0, 1.02, 0.52], r: [-0.4, 0, 0] }, 0.09);
    for (const d of [-1, 1]) k.box(0.32, 0.15, 0.08, '#ffd05a', { p: [d * 0.2, 1.03, 0.58], r: [-0.4, 0, 0] }, 0.04, 0.4);
  },
  torso(k) {
    k.torus(0.2, 0.09, '#ffcf33', { p: [0, 0.52, 0.02], r: [Math.PI / 2, 0, 0] });
    k.tube([[0.14, 0.5, -0.12], [0.3, 0.42, -0.45], [0.5, 0.5, -0.75], [0.66, 0.34, -1.02]], 0.085, '#ffcf33');
    k.box(0.07, 0.45, 0.04, '#ffffff', { p: [0, 0.24, 0.255], r: [-0.12, 0, 0] });
  },
};
const lela: Look = {
  skin: '#e6b48c', top: '#d6358f', sleeve: '#d6358f', pants: '#7a3b1d', shoes: '#f5be3b', lash: true,
  head(k) {
    const hair = '#8d8796';
    k.add(cap(1.72), hair, { p: [0, 0.56, -0.05], r: [-0.55, 0, 0] });
    k.ball(0.34, hair, { p: [0, 0.72, -0.62], s: [1.1, 0.9, 0.8] });
    sideburns(k, hair);
    for (const d of [-1, 1]) k.torus(0.165, 0.026, '#f5be3b', { p: [d * 0.215, 0.52, 0.615] });
    k.capsule(0.018, 0.06, '#f5be3b', { p: [0, 0.55, 0.64], r: [0, 0, Math.PI / 2] });
    k.ball(0.12, '#ff6fae', { p: [0.46, 0.95, 0.2] });
  },
  torso(k) {
    k.lathe([[0.26, -0.36], [0.31, -0.34], [0.33, 0.02], [0.3, 0.04]], '#7a3b1d', { s: [1, 1, 0.9] });
    for (let i = 0; i < 9; i++) k.ball(0.04, '#f2c777', { p: [Math.sin(i * 0.7) * 0.32, -0.28 + (i % 3) * 0.12, Math.cos(i * 0.7) * 0.29] });
    k.box(0.1, 0.45, 0.04, '#f5be3b', { p: [0.06, 0.24, 0.26], r: [-0.12, 0, 0.35] });
  },
  armR(k) {
    k.cyl(0.022, 0.022, 1.5, '#7a3b1d', { p: [0.26, 0.35, 0.08] });
    k.add(new THREE.ConeGeometry(0.62, 0.32, 10, 1), '#ff6fae', { p: [0.26, 1.12, 0.08] });
    k.torus(0.56, 0.03, '#f5be3b', { p: [0.26, 0.99, 0.08], r: [Math.PI / 2, 0, 0] });
  },
};
const bimo: Look = {
  skin: '#d79a6b', top: '#6a3fd0', sleeve: '#6a3fd0', pants: '#241a4a', shoes: '#1a1433',
  head(k) {
    const hair = '#2f2250';
    k.add(cap(1.7), hair, { p: [0, 0.56, -0.06], r: [-0.6, 0, 0] });
    for (let i = 0; i < 13; i++) { const a = i * 2.4; const r = 0.2 + (i / 13) * 0.42; k.add(new THREE.ConeGeometry(0.16, 0.42, 8), hair, { p: [Math.sin(a) * r, 1.2 - r * 0.45, Math.cos(a) * r - 0.05], r: [Math.cos(a) * r * 1.8, 0, -Math.sin(a) * r * 1.8] }); }
  },
  torso(k) {
    k.lathe([[0.3, -0.3], [0.37, -0.28], [0.33, 0.1], [0.29, 0.12]], '#4a2aa6', { s: [1, 1, 0.9] });
    for (let i = 0; i < 12; i++) k.ball(0.035, '#ffe27a', { p: [Math.sin(i * 2.1) * 0.33, -0.2 + (i % 6) * 0.1, Math.cos(i * 2.1) * 0.29] }, 0.7);
    k.cyl(0.11, 0.09, 0.62, '#f5be3b', { p: [0.05, 0.38, -0.36], r: [0, 0, -0.75] });
    k.cyl(0.14, 0.14, 0.14, '#241a4a', { p: [0.28, 0.61, -0.36], r: [0, 0, -0.75] });
  },
};

export const CHARACTERS: Record<string, () => THREE.Object3D> = {
  char_ratna: () => {
    const g = build(ratna);
    for (const [n, d] of [['armL', -1], ['armR', 1]] as const) { const k = new Kit(); puff(k, d, '#f6b82e'); k.torus(0.1, 0.025, '#f7dfb0', { p: [d * 0.13, -0.17, 0], r: [Math.PI / 2, d * 0.62, 0] }); g.getObjectByName(n)!.add(k.mesh(`${n}_puff`)); }
    return g;
  },
  char_togar: () => build(togar), char_sekar: () => build(sekar), char_wayan: () => build(wayan),
  char_mince: () => build(mince), char_ujang: () => build(ujang), char_lela: () => build(lela), char_bimo: () => build(bimo),
};
