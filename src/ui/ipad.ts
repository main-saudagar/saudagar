/** Panduan bermain di iPad: alamat jaringan lokal sebagai kode QR, dan cara memasang ke Layar Utama. */
import qrcode from 'qrcode-generator';
import { TITLE } from '../config';
import { esc } from './dom';

export const onIPad = /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Sudah dibuka dari ikon di Layar Utama. */
export const installed = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;

export const LOCAL = /^(localhost|127\.|\[::1\])/;
/** Alamat yang bisa dibuka perangkat lain. Null bila komputer tidak terhubung ke jaringan. */
export async function address(): Promise<string | null> {
  if (!LOCAL.test(location.host)) return location.href.split('#')[0]!;
  try { return ((await (await fetch('/__lan')).json()) as { urls: string[] }).urls[0] ?? null; } catch { return null; }
}
export function qrSvg(url: string): string { const qr = qrcode(0, 'M'); qr.addData(url); qr.make(); return qr.createSvgTag({ scalable: true, margin: 2 }); }
export async function ipadGuide(): Promise<string> {
  const install = [`Di Safari, ketuk <b>Bagikan</b>, lalu <b>Tambah ke Layar Utama</b>.`, `Buka ${TITLE} dari ikonnya supaya tampil layar penuh.`];
  const list = (steps: string[]) => `<ol class="help">${steps.map((x) => `<li>${x}</li>`).join('')}</ol>`;
  const done = '<button class="btn gold big" data-y>Mengerti</button>';
  if (onIPad) return `<h2>Pasang di iPad</h2>${list(install)}${done}`;
  const url = await address();
  if (!url) return `<h2>Buka di iPad</h2><p>Alamat untuk iPad tidak ditemukan. Sambungkan komputer ini ke Wi-Fi, jalankan game dengan <b>npm run ipad</b>, lalu buka menu ini lagi.</p><div class="row">${done}</div>`;
  const same = LOCAL.test(location.host);
  return `<h2>Buka di iPad</h2><div class="qr"><div>${qrSvg(url)}</div><div>${list([
    ...(same ? ['Sambungkan iPad ke Wi-Fi yang sama dengan komputer ini.'] : []), 'Pindai kode ini dengan Kamera iPad.', ...install])}<p class="url">${esc(url)}</p></div></div>
    ${same ? '<p>Biarkan komputer ini menyala selama bermain.</p>' : ''}<div class="row">${done}</div>`;
}
