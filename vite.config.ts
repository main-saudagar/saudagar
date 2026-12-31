import { networkInterfaces } from 'node:os';
import type { Connect, Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** `/__lan`: alamat komputer ini di jaringan lokal, untuk kode QR "Buka di iPad". */
function lan(): Plugin {
  const rank = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
  const serve: Connect.NextHandleFunction = (req, res) => {
    const port = req.headers.host?.split(':')[1];
    const ips = Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')).map((n) => n!.address);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ urls: ips.sort((a, b) => rank(a) - rank(b)).map((ip) => `http://${ip}${port ? `:${port}` : ''}/`) }));
  };
  return { name: 'lan', configureServer: (s) => { s.middlewares.use('/__lan', serve); }, configurePreviewServer: (s) => { s.middlewares.use('/__lan', serve); } };
}
export default defineConfig({
  base: './',
  plugins: [lan()],
  build: { target: 'es2022', chunkSizeWarningLimit: 3000 },
  test: { include: ['tests/**/*.test.ts'] },
});
