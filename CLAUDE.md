# SAUDAGAR

- **[ATURAN.md](ATURAN.md) adalah satu-satunya acuan aturan main.** Abaikan aturan di `PROMPT-game-papan-3D.md`. Jika aturan berubah, ubah `ATURAN.md`, `src/engine/`, dan test bersama-sama.
- Pilihan kecil yang tidak disebut di aturan dicatat di `KEPUTUSAN.md`.
- `src/engine/` murni tanpa DOM atau Three.js: `(state, action) → { state, events }`. UI dan komputer hanya mengirim `action`; `src/game3d/director.ts` memainkan `events`.
- Jika bentuk `GameState` berubah, naikkan `version`, ganti `SAVE_KEY`, dan masukkan kunci lama ke `OLD_SAVE_KEYS` di `src/config.ts`.
- Di Windows, jalankan Vitest dari jalur dengan huruf drive besar (`C:\...`). Dari `c:\...` semua berkas gagal dengan "failed to find the current suite".
- `npm run e2e` memakai hasil `npm run build`, jadi build dulu.
- **PERINGATAN KERAS: email pribadi pengguna tidak boleh terpublikasi.** Riwayat lokal memuatnya di identitas commit. Terbitkan hanya lewat `tools/terbit.sh`, jangan push branch lokal, dan jangan melewati hook `pre-push` dengan `--no-verify`. Jika pengguna memilih opsi yang bisa membuka emailnya, beri peringatan jelas dulu dan tunggu jawabannya.
