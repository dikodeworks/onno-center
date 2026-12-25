# onno-center

Versi ringan dan modern dari situs [Onno Center](http://onnocenter.or.id): satu halaman HTML5 responsif, tanpa framework dan tanpa proses build. Berjalan di Cloudflare Workers: `public/` berisi situsnya, `src/worker.js` memperbarui "Video terbaru" dan jumlah pengikut.

## Menjalankan di komputer sendiri

```sh
python3 -m http.server 8000 -d public
```

Di sini "Video terbaru" memakai daftar tetap di `public/index.html`. Untuk mencoba lengkap dengan Worker-nya (perlu Node.js 22 ke atas): `npx wrangler dev`.

## Memasang di Cloudflare Workers

Lewat GitHub, tanpa memasang apa pun di komputer:

1. Buka dashboard Cloudflare, menu **Workers & Pages**, buat Worker baru dari repositori GitHub ini.
2. Nama Worker harus `onno-center`, sama dengan `wrangler.jsonc`. Perintah build dikosongkan; perintah deploy `npx wrangler deploy`.
3. Setelah itu setiap push ke `main` langsung terpasang.

Atau dari komputer yang punya Node.js 22 ke atas: `npx wrangler login`, lalu `npx wrangler deploy`.

Penyimpanan KV dan jadwal tiap menit dibuat otomatis saat deploy pertama. Jadwal baru bisa butuh sampai 15 menit untuk mulai berjalan.

## Mengubah isi

- **Teks:** di `public/index.html`. Bahasa Indonesia ada di dalam elemen, bahasa Inggris di atribut `data-en`. Ubah keduanya bersamaan.
- **Video terbaru:** terisi otomatis dari YouTube, lihat di bawah.
- **Penghargaan:** daftar `ul.awards` di bagian Profil. Isinya mengikuti [wiki Onno Center](https://lms.onnocenter.or.id/wiki/index.php/Onno_W._Purbo#Penghargaan); tambahkan yang baru di baris paling atas.
- **Latar beranimasi:** gambar SVG di blok `latar` pada `public/index.html` (wajanbolic, internet, OpenBTS, AI, Linux, RT/RW-net, keamanan siber, VoIP, server, mesh, eBook, IoT); posisi dan geraknya di `public/assets/style.css`.
- **Jumlah pengikut:** terisi otomatis, lihat di bawah. Angka di bagian `#sosial` hanya cadangan (dicek 25 Desember 2026).
- **Perjalanan IT Camp:** satu `<li data-tahun="…">` per tahun di bagian `#itcamp`. Foto di `public/assets/img/camp/` (`tahun-nomor.webp`); kelas `n1`, `n2`, `n3`, `n5` sesuai jumlah foto, `n0` jika belum ada. Tahun baru cukup ditambah sebagai `<li>`, tombolnya muncul sendiri.
- **Sketsa di latar:** `public/assets/img/sketsa/`. Wajah dari gambar utama situs lama; peserta IT Camp 2026, seminar, dan wajanbolic dibuat dari foto kegiatan Onno Center.
- **Tautan:** jalankan `python3 cek-tautan.py` untuk memastikan semuanya masih hidup.
- **Warna:** variabel di bagian atas `public/assets/style.css`. Hanya biru yang jadi aksen; kartu putih bergaris bisa diklik, kartu abu-abu hanya informasi.

Font: Google Sans (SIL Open Font License).

Foto IT Camp 2026 diambil dari akun [Threads resmi Onno Center](https://www.threads.com/@onno.center.international). Logo diambil dari foto profil [Instagram resminya](https://www.instagram.com/onno.center.international/) (640 px, latar dibuat transparan). Karikatur Onno W. Purbo di bagian pembuka digambar untuk situs ini berdasarkan foto di [situs Alumni ITB](https://alumni.itb.ac.id/wp-content/uploads/2020/11/onno-w.jpg).

Ikon media sosial: [Simple Icons](https://simpleicons.org) (CC0). Ikon lainnya: [Lucide](https://lucide.dev) (ISC).

## Video terbaru (otomatis dari YouTube)

`src/worker.js` mengambil 9 video terbaru dari kanal Onno Center tiap menit dan menyimpannya di KV; halaman membacanya lewat `/data/feed.json`, juga tiap menit. Bila YouTube sedang gangguan, daftar terakhir tetap tampil. Riwayat dan galatnya ada di dashboard Cloudflare, bagian log Worker.

Judul `OWP 20261216 EduSummit 0` otomatis ditampilkan sebagai "EduSummit 0" dengan tanggal 16 Des 2026. Judul dengan format lain tampil apa adanya, dengan tanggal unggahnya.

Feed publik YouTube bisa terlambat sekitar 15 menit. Supaya lebih cepat, buat kunci YouTube Data API v3 (gratis) di Google Cloud Console, lalu simpan sebagai secret `YOUTUBE_API_KEY` di pengaturan Worker. Jangan tulis kuncinya di repositori.

## Jumlah pengikut (otomatis tiap 24 jam)

`src/worker.js` membaca angka pengikut dari halaman publik X, YouTube, LinkedIn, dan Instagram sekali sehari mulai pukul 07.00 WIB, satu akun per menit. Alamat dan polanya ada di `ACCOUNTS`. Bila suatu akun gagal dibaca, angka terakhirnya tetap tampil dan galatnya tercatat di log Worker (`Pengikut …`).

X, LinkedIn, dan Instagram tidak menyediakan cara ini secara resmi (`robots.txt` mereka menolak pembacaan otomatis), jadi sewaktu-waktu bisa diblokir. Untuk YouTube, secret `YOUTUBE_API_KEY` di atas otomatis dipakai sebagai jalur resminya.
