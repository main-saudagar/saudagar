/** Permainan lengkap dengan papan 3D: di satu perangkat, jarak jauh, dan layar TV. */
import { App } from './app';
import { renderAudio } from './audio/audio';
import { loadAssets } from './game3d/assets';
import { loadPhysics } from './game3d/dice';
import { tempo } from './game3d/tempo';
import { World } from './game3d/world';
import { cleanCode } from './net/wire';
import { UI, type Portraits } from './ui/ui';

export async function boot(): Promise<void> {
  const loading = document.getElementById('loading')!;
  const bar = loading.querySelector<HTMLElement>('i')!;
  await Promise.all([loadAssets((r) => { bar.style.width = `${r * 90}%`; }), loadPhysics(), document.fonts.load('800 40px "Bricolage Grotesque Variable"'), document.fonts.load('40px "Bowlby One"')]);
  const world = new World(document.getElementById('scene') as HTMLCanvasElement);
  world.build();
  const ui = new UI();
  ui.portraits = Object.fromEntries(Object.entries(world.portraits).map(([k, v]) => [k, v.map((c) => c.toDataURL())])) as unknown as Portraits;
  const shots = new Map<string, string>();
  ui.bodyShot = (c, mood) => { const k = `${c}${mood}`; let u = shots.get(k); if (!u) { u = world.snapshot(c, mood, 'body', 512).toDataURL(); shots.set(k, u); } return u; };
  const app = new App(world, ui);
  app.home();
  loading.remove();
  const room = new URLSearchParams(location.search).get('room'); if (room) app.remote(cleanCode(room));
  // Pegangan untuk test end-to-end dan pengukuran performa.
  Object.assign(window, { __app: app, __tempo: tempo, __render: renderAudio });
}
