import { defineConfig, devices } from '@playwright/test';
const gpu = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
// Satu per satu: dua browser 3D sekaligus membuat komputer 8 GB kehabisan tenaga dan waktu tes habis.
export default defineConfig({
  testDir: 'e2e', timeout: 330_000, fullyParallel: true, workers: 1, reporter: 'list',
  use: { baseURL: 'http://localhost:4173' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true },
  projects: [
    { name: 'chrome', testIgnore: /ipad|online|tv/, use: { channel: 'chrome', viewport: { width: 800, height: 600 }, launchOptions: { args: gpu } } },
    // Butuh internet: dua browser bertemu lewat perantara pesan yang sebenarnya.
    { name: 'jarak-jauh', testMatch: /online|tv/, use: { channel: 'chrome', viewport: { width: 640, height: 480 }, launchOptions: { args: gpu } } },
    { name: 'ipad', testMatch: /flow|ipad/, use: { ...devices['iPad Pro 11 landscape'] } },
    { name: 'ipad-tegak', testMatch: /ipad/, use: { ...devices['iPad Pro 11'] } },
  ],
});
