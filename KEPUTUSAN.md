# Keputusan kecil

Hal yang tidak disebut di dokumen, beserta pilihannya.

## Aturan
Aturan utama ada di [ATURAN.md](ATURAN.md). Di bawah ini hanya hal yang tidak disebut di sana.
- **Urutan main:** semua pemain diurutkan dari lemparan tertinggi ke terendah. Yang seri melempar ulang hanya di antara mereka.
- **Giliran pindah otomatis** setelah petak selesai dijalankan. Tidak ada tombol "Selesai".
- **Panel beli tetap muncul saat uang kurang**, dengan tombol Beli nonaktif, supaya pemain tahu petaknya dijual.
- **Hotel dijual satu rumah demi satu rumah** (hotel, lalu 4 rumah, dan seterusnya), masing-masing setengah harga rumah.
- **Utang lunas otomatis** begitu uang cukup, jadi tidak ada tombol "Bayar" di panel uang kurang.
- **Jual otomatis** selalu mengambil penjualan bernilai terkecil berikutnya: satu rumah, atau tanah yang sudah kosong.
- **Bangkrut diproses otomatis** bila uang + setengah harga semua aset tetap tidak cukup.
- **Tukar** harus berisi minimal satu properti dan kedua pihak harus memberi sesuatu. Kartu bebas penjara tidak bisa ditukar.
- **Tawaran bangun** tidak muncul jika uang kurang untuk satu rumah atau kota sudah hotel. Pilihan awalnya jumlah terbanyak yang mampu dibayar.
- **"Putaran" dihitung per pemain,** bukan per ronde permainan: selesai saat pemain itu lewat atau berhenti di MULAI.
- **Parkir Bebas berlaku saat itu juga,** bukan giliran berikutnya. Masuk Penjara tidak bisa dipilih. Dadu kembar tetap memberi lemparan tambahan setelah sampai.
- **Putaran pertama:** kartu "Maju ke MULAI" dan kartu maju lain yang melewati MULAI ikut dihitung. Pemain tetap boleh mendapat properti lewat tukar.
- **Mode Cepat, kekayaan sama:** dibandingkan uang tunai, lalu urutan main.
- **Mode Klasik tidak diberi batas ronde** di dalam game. Batas 500 ronde hanya untuk simulasi.
- **Komputer di penjara:** pakai kartu jika ada, bayar jika tersisa minimal $2.000, selain itu coba angka kembar.
- **Tiga kali kembar** dihitung per giliran. Lemparan ketiga tidak menggerakkan bidak. Lemparan kembar untuk keluar dari penjara tidak dihitung.

## Main jarak jauh
- **Tanpa server sendiri.** Pesan lewat perantara MQTT publik (EMQX, cadangannya HiveMQ). Sambungan langsung antarperangkat (WebRTC/PeerJS) sudah dicoba dan ditolak: relay gratisnya tidak berfungsi, padahal jaringan seluler sering membutuhkannya.
- **Pembuat ruang menjalankan engine.** Tamu mengirim aksi dan menerima keadaan beserta `events`. Aksi dari jaringan disaring (`cleanAction`) lalu tetap diperiksa engine.
- **Tidak dienkripsi dari ujung ke ujung.** Yang lewat hanya nama panggilan dan jalannya permainan. Kode ruang acak 7 karakter; huruf pertamanya menunjuk perantara.
- **Pesan hilang** ditangani dengan nomor langkah: tamu yang tertinggal meminta keadaan utuh, dan aksi yang belum dijawab dikirim ulang.
- **Tanpa kabar 13 detik** dianggap terputus. Kursi kembali saat tersambung lagi; dari perangkat lain, pakai nama yang sama.
- **Pembuat ruang memuat ulang halaman:** pilih "Lanjutkan ruangmu". Kodenya tetap sama.
- **Tab tersembunyi** melompati animasi supaya pemain lain tidak menunggu.
- **Repo publik** hanya menerima salinan bersih lewat `tools/terbit.sh`. Jangan push branch lokal langsung: riwayatnya memuat email pribadi dan gambar referensi milik game lain.

## Suara
- **Penyebut giliran** memakai suara Bahasa Indonesia bawaan perangkat, karena nama pemain bebas diketik sehingga tidak bisa direkam lebih dulu. Tanpa suara Indonesia, hanya nada giliran yang berbunyi.
- **Nada giliran berbeda untuk setiap tokoh.** Giliran di perangkat sendiri mendapat satu nada tambahan.
- **Musik** ditulis sebagai deretan nada di `src/audio/songs.ts`. Lagu mendesak diputar di tiga ronde terakhir mode Cepat, atau saat pemain tinggal dua.
- **Musik tidak pernah dikecilkan atau dijeda** oleh giliran, efek, atau ucapan. Jika perangkat menghentikan musik saat berbicara, penyebut giliran berhenti dipakai di perangkat itu dan hanya nadanya yang berbunyi. Menyalakan sakelarnya lagi berarti mencoba ulang.
- **Suara tetap berbunyi saat iPad dalam mode hening**, seperti pemutar musik. Mematikannya lewat tombol suara di game.

## Tampilan
- **Kartu pemain** memakai warna tokohnya: wajah menonjol dari medali, nama di pita, uang dan aset di badan kartu. Wajahnya senang atau kaget sebentar saat uangnya berubah. Mahkota menandai pemain terkaya.
- **Papan nama giliran** selalu tampil di bawah dengan warna tokoh, ada panah di atas bidaknya, dan tepi layar menyala saat pemain harus memilih.
- **Kaki ubin** tanpa tulisan jual atau sewa; bedanya dari warna. Harga jual berangka gelap di atas kuning pucat, sewa berangka putih di atas warna pemilik. Wajah pemilik tidak ditampilkan di ubin.
- **Uang sewa terbang** dari kartu pembayar ke kartu penerima. Mulai $1.000 nominalnya tampil besar, mulai $5.000 memakai pita selebar layar, mulai $10.000 ditambah hujan uang dan guncangan. Jika perangkat meminta gerakan dikurangi, lembaran uangnya tidak ditampilkan.
- **Kartu bangun** membandingkan "Sekarang" dan "Setelah dibangun". Biaya bangun memakai kotak putih bergaris merah bertanda minus; sewa yang didapat memakai kotak hijau bertanda plus. Daftar sewa hanya ada di kartu beli, sebagai tabel tanpa kotak supaya tidak mirip tombol.
- **Jeruji** tampil di depan bidak yang dipenjara. Alasan keluar atau tetap di penjara selalu disebut.
- **Tombol bayar dan kartu di penjara** mengabaikan ketukan 0,45 detik pertama, supaya ketukan untuk mempercepat animasi tidak membayar tanpa sengaja.
- **Tema pos udara:** kartu bergaya amplop pos udara, gambar kota sebagai prangko, tombol utama berbentuk tiket. Dunia di luar papan memakai suasana siang.
- **Peta dunia** memakai garis pantai Natural Earth yang disederhanakan (`src/game3d/coasts.ts`). Pin menandai letak asli setiap kota dan berubah menjadi warna pemiliknya. Landmark digeser sedikit supaya tidak bertumpuk.
- **Kamera mendekat hanya selama bidak berjalan.** Selain itu ukuran papan tidak pernah berubah: panel dan laci terbuka di atasnya. Tombol kamera mematikan gerak mendekat; jika perangkat meminta gerakan dikurangi, gerak itu mati sejak awal.
- **Landmark 3D tiap kota** (`tools/models/cities.ts`) berputar di kartu beli, muncul besar di bingkai "DIBELI!", lalu berdiri di kaveling kota itu selama ada pemiliknya. Kairo, Rio, Jakarta, Sydney, Paris, dan New York memakai landmark wilayahnya. Pelabuhan, bandara, listrik, dan air memakai modelnya sendiri.
- **Gerak** memakai pegas dan satu lintasan menyambung per perjalanan (`src/game3d/motion.ts`). Bidak dan mobil punya bayangan sendiri karena peta bayangan tidak dihitung tiap frame.
- **Panel selalu di kanan,** atau lembar bawah saat layar tegak.
- **HP** (sisi pendek layar paling besar 500px): mendatar, pemain di kolom kiri dan tombol di kolom kanan supaya papan setinggi layar; tegak, papan dilihat lebih dari atas dan berada di tengah.
- **iPad:** dimainkan di Safari atau dipasang ke Layar Utama, mendatar maupun tegak. Tombol "Buka di iPad" di lobi menampilkan kode QR alamat komputer di Wi-Fi yang sama.
- **Baris depan menghadap laut:** kavelingnya berada di antara ubin dan laut, seperti di referensi. Baris lain di luar papan.
- **Lemparan dadu direkam lebih dulu sedikit demi sedikit** saat permainan berjalan, lalu diputar ke arah ayunan pemain, supaya gambar tidak membeku saat dadu dilepas. Komputer juga mengocok dadunya selagi nampan terangkat.
- **Papan diam selama nampan dadu terangkat:** papan difoto sekali dan hanya dadu yang digambar tiap frame, supaya lemparannya mulus. Laut dan mobil berhenti sebentar, lalu lanjut dari tempat yang sama.
- **Landmark di kartu berdiri di depan prangko** dan yang tinggi menjulang keluar dari bingkai kartu.
- **Bidak dan bangunan dicondongkan ke kamera** supaya wajah dan fasad terlihat dari atas. Di kamera sisipan posisinya kembali tegak.
- **Bidak lain disembunyikan di kamera sisipan** bila terlalu dekat dengan pusat perhatian.
- **Layar pembuka** memilih cara main lewat tiga kartu pos: di TV, di satu device (langsung ke lobi), dan jarak jauh. Permainan tersimpan disebut di kartunya. Keluar dari ruang TV atau jarak jauh kembali ke sini; permainan di satu perangkat kembali ke lobi.
- **Layar TV hanya menonton.** Tidak ada tombol selama permainan berjalan; hanya **Mulai** di ruang tunggu dan **Main lagi** di layar pemenang. Menyentuh layar memunculkan kode ruang, suara, dan keluar selama 5 detik. Papan di bawah menyebut siapa yang ditunggu dan apa yang sedang ia putuskan; status penjara tertulis merah di kartu pemain. Ukuran kartu dan papan giliran sama dengan permainan biasa, supaya papan permainan mendapat ruang terbesar.
- **Layar TV hemat daya:** paling banyak 30 gambar per detik (60 selama dadu dikocok dan dilempar), lebar gambar 3D sekitar 1.440 piksel, dan gambar 3D berhenti total 2,5 detik setelah permainan menunggu pilihan pemain.
- **HP baru menerima hasil setelah animasinya selesai di TV,** supaya hasil dadu tidak bocor lebih dulu.
- **Halaman HP terpisah dan ringan** (`?hp=KODE`, `src/phone/`): tanpa 3D dan tanpa musik. Wajah tokoh memakai potret siap pakai dari `npm run faces`.
- **HP selalu mendatar.** Jika layarnya tegak atau rotasinya terkunci, tampilannya diputar lewat CSS.
- **Mengocok dadu di HP:** tahan tombol lalu lepas, atau kocok HP-nya. Butuh tiga hentakan dalam 0,9 detik, lalu dadu jatuh setelah HP diam 0,38 detik. Di penjara kocokan HP dimatikan karena ada pilihan lain.
- **Kursi = tokoh.** Setiap tokoh hanya bisa dipakai satu kursi. Awalnya satu manusia dan tiga komputer.
- **Model dibuat lewat geometri Three.js lalu diekspor ke GLB**, karena Blender tidak terpasang. `npm run models` tidak menimpa entri manifest yang `source`-nya sudah diganti.
- **Musik dan efek suara disintesis sendiri**, jadi tidak menambah unduhan.
- **Tombol Asetku, Bangun, dan Tukar** hanya muncul jika ada isinya atau bisa dipakai, sehingga giliran pertama hanya menampilkan tombol dadu.
- **Kalimat di Bantuan mengikuti sakelar Aturan** yang sedang berlaku.

## Belum digarap (menunggu tinjauan tahap 3)
- Tujuh tokoh selain Ratna masih versi dasar.
- Dua tumpukan kartu di tengah papan belum ada.
- Kompresi meshopt/KTX2 dan target 60/40 fps masuk tahap 6.
