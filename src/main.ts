import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource/bowlby-one/latin-400.css';
import './ui/style.css';
import './ui/screens.css';
import { TITLE } from './config';

document.title = TITLE;
document.querySelector('#loading h1')!.textContent = TITLE;
// Safari di iPad mengabaikan user-scalable=no; cubitan akan memperbesar halaman, bukan papan.
document.addEventListener('gesturestart', (e) => e.preventDefault());
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* hanya cadangan luring */ });
// Halaman HP tidak pernah mengunduh mesin 3D, fisika, atau model: itulah yang membuatnya ringan dan hemat baterai.
const page = new URLSearchParams(location.search).has('hp') ? import('./phone/phone') : import('./table');
page.then((m) => m.boot()).catch((e: unknown) => {
  console.error(e);
  document.querySelector('#loading p')!.textContent = 'Gagal memuat. Periksa koneksi, lalu muat ulang halaman.';
});
