# SAUDAGAR

Game papan jual-beli properti 3D bertema keliling dunia. Statis, tanpa server. Aturan main ada di [ATURAN.md](ATURAN.md).

```
npm install
npm run dev       # main di http://localhost:5173
npm test          # aturan, dadu, simulasi 1.000 Cepat + 1.000 Klasik
npm run build     # hasil di dist/
npm run ipad      # build lalu sajikan di Wi-Fi; "Main di satu device", lalu "Buka di iPad" untuk kode QR
npm run e2e       # alur di Chrome dan iPad/WebKit (setelah build); proyek "jarak-jauh" butuh internet
npm run papan     # potret ulang papan untuk kartu di layar pembuka (setelah build, bila rupa papan berubah)
npm run models    # buat ulang model GLB
npm run faces     # potret ulang wajah tokoh untuk halaman HP (setelah build, bila model tokoh berubah)
```

## Main di iPad

1. Jalankan `npm run ipad`, buka http://localhost:4173, tekan **Main di satu device**, lalu **Buka di iPad** di lobi.
2. Sambungkan iPad ke Wi-Fi yang sama dan pindai kode QR-nya. Jika Windows bertanya soal firewall, izinkan jaringan privat.
3. Di Safari, ketuk **Bagikan**, lalu **Tambah ke Layar Utama** supaya tampil layar penuh.

Komputer harus tetap menyala. Supaya iPad bisa main tanpa komputer dan tanpa internet, taruh isi `dist/` di hosting HTTPS; berkasnya otomatis tersimpan setelah dibuka sekali.

## Main jarak jauh

1. Buka https://main-saudagar.github.io/saudagar/. Alamat ini terbit otomatis dari `main` lewat `.github/workflows/pages.yml`; jika pindah hosting, ubah `PUBLIC_URL` di `src/config.ts`.
2. Di layar pembuka, tekan **Main jarak jauh**, lalu **Buat ruang**. Bagikan tautan atau kodenya.
3. Teman membuka tautan itu, mengisi nama, lalu menekan **Masuk**.

Perangkat pembuat ruang harus tetap terbuka selama bermain. Pesan lewat perantara MQTT publik tanpa jaminan layanan; daftarnya ada di `src/net/wire.ts`.

## Main di TV

Satu perangkat (misalnya iPad) menampilkan permainan, dan setiap pemain memakai HP-nya. Semuanya butuh internet.

1. Sambungkan iPad ke TV lewat **Duplikasi Layar** (AirPlay) di Pusat Kontrol, atau kabel HDMI.
2. Di iPad, buka situsnya dan tekan **Main di TV**, lalu **Buka layar TV**.
3. Setiap pemain memindai kode QR di TV, mengisi nama, memilih tokoh, lalu menekan **Masuk**. HP pertama yang masuk bisa mengubah mode dan aturan serta menambah komputer.
4. Kalau semua sudah siap, tekan **Mulai** di iPad. Setelah selesai, **Main lagi** juga ditekan di iPad.

Jika iPad tertutup di tengah permainan, buka lagi **Main di TV** dan lanjutkan permainan yang tersimpan; HP menyambung sendiri.

Judul ada di `src/config.ts`. Untuk mengganti model, taruh GLB baru dan ubah entrinya di `public/assets/manifest.json`. Tokoh pengganti harus memakai nama node yang sama: `hips`, `torso`, `head`, `armL`, `armR`, `legL`, `legR`, `eyes_*`, `mouth_*`.
