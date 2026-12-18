# Sigma Post

Situs berita dengan tampilan biru muda dan ruang redaksi. Next.js (App Router), TypeScript, Neon Postgres lewat Drizzle ORM, dideploy di Vercel.

Arah desain ada di `DESIGN.md`. Logo Sigma Post bersifat sementara.

## Isi

- Pembaca: beranda, Terkini, kategori, artikel, pencarian, mode gelap, kontrol ukuran teks, berbagi ke WhatsApp.
- Ruang redaksi (`/admin`): daftar berita, editor dengan riwayat revisi, catatan internal, penguncian edit, notifikasi, jadwal tayang, pengaturan beranda, pengguna dan peran.
- Peran: Penulis, Editor, Redaktur. Tabel hak ada di halaman Pengguna dan peran.
- Editor: toolbar di atas isi berita (subjudul, kutipan, daftar, tebal, miring, tautan; pintasan Ctrl+B, Ctrl+I, Ctrl+K). Dalam teks berlaku `**tebal**`, `*miring*`, dan `[teks](alamat)`; hanya alamat http, https, atau alamat di situs ini yang jadi tautan.
- Simpan otomatis: judul, ringkasan, dan isi tersimpan sendiri 4 detik setelah berhenti mengetik, hanya untuk draf dan berita dalam review. Berita terbit atau terjadwal tidak pernah diubah otomatis. Simpan otomatis tidak membuat revisi, dan ditolak bila berita diubah di tab lain atau dikunci orang lain. Foto, slug, dan jadwal tetap perlu tombol Simpan. Peramban memperingatkan bila halaman ditutup dengan isian belum tersimpan.
- Pratinjau: tombol Pratinjau membuka tampilan pembaca dari isi yang tersimpan (setelah menyimpan otomatis lebih dulu), untuk berita yang belum terbit juga. Hanya bisa dibuka setelah masuk.
- Topik: tiap berita bisa diberi sampai 5 topik (isian "Topik" di editor, dipisah koma). Topik tampil di bawah berita dan punya halaman `/topik/nama-topik`. Topik yang belum punya berita terbit tidak bisa dibuka, jadi topik dari draf tidak bocor.
- Halaman penulis: nama penulis di baris byline menaut ke `/penulis/{id}` berisi profil singkat (diisi di Akun saya) dan daftar tulisannya. Email dan peran tidak pernah ditampilkan, dan akun yang belum menerbitkan apa pun tidak punya halaman publik.
- Koreksi: isi "Catatan koreksi" di editor. Catatan tampil di bawah berita beserta tanggalnya, dan semua koreksi terkumpul di `/koreksi` (ada tautannya di footer).
- Log audit (Redaktur saja, menu "Log audit"): mencatat masuk dan keluar, perubahan keamanan akun, pembuatan, penerbitan, penjadwalan, penghapusan, pemulihan revisi, dan perubahan koreksi berita, pengaturan beranda, serta pengguna. Isi berita, kata sandi, dan kode tidak pernah dicatat. Catatan hanya bisa dibaca dari aplikasi, tidak ada tombol hapus atau ubah.
- SEO: `/sitemap.xml`, `/robots.txt`, umpan RSS di `/feed.xml`, tautan kanonis, Open Graph, dan data terstruktur `NewsArticle` di tiap berita. Halaman admin dan hasil pencarian tidak diindeks. Pastikan `NEXT_PUBLIC_SITE_URL` berisi alamat produksi, karena semua alamat penuh diambil dari sana. Setelah situs tayang, daftarkan `/sitemap.xml` di Google Search Console.
- Foto yatim (terunggah tetapi tidak dipakai berita mana pun, termasuk foto lama yang diganti) dihapus otomatis oleh cron harian setelah 24 jam. Ubah masa tenggang dengan `ORPHAN_GRACE_MINUTES`.
- Laporan kesalahan dari pembaca: formulir "Menemukan kesalahan? Laporkan ke redaksi" di bawah tiap berita (jenis, uraian, email opsional). Masuk ke kotak masuk `/admin/laporan` (Editor dan Redaktur, lencana jumlah di menu), ditandai sudah ditindaklanjuti atau ditolak, dan tercatat di log audit. Dilindungi pemeriksaan asal permintaan, batas ukuran, kolom jebakan bot, dan batas laju (3 per alamat dan 6 per berita setiap 15 menit; alamat IP hanya disimpan sementara di tabel batas laju dan dibersihkan dalam 24 jam). Laporan yang sudah ditangani dihapus otomatis oleh cron harian setelah 180 hari, bersama email pelapor (migrasi 0006).
- Analitik redaksi (`/admin/analitik`, Editor dan Redaktur): kunjungan per hari (7, 30, atau 90 hari), perbandingan dengan periode sebelumnya, berita terbanyak dibaca, sumber (mesin pencari, media sosial, langsung, situs lain), dan kategori. Hanya hitungan per berita per hari per jenis sumber yang disimpan, tanpa IP atau pengenal pengunjung; robot disaring. Grafik punya tooltip, papan ketik (panah kiri kanan), dan tabel pengganti. Hitungan harian mulai dari saat fitur aktif (migrasi 0005).
- Foto di dalam isi berita: tombol Foto di toolbar mengunggah foto, meminta teks alternatif (wajib) dan keterangan, lalu menyisipkannya sebagai paragraf `![alt](alamat "keterangan")`. Hanya foto unggahan situs ini yang tampil sebagai gambar; alamat luar tidak pernah jadi gambar. Foto isi ikut srcset dan ukuran, dan tidak dihapus oleh pembersihan foto yatim.
- Gambar berbagi otomatis: berita tanpa foto utama memakai kartu judul dari `/og/[slug]` (1200x630, huruf Newsreader di `src/assets`, lisensi OFL).
- Pencarian: teks penuh berbobot (judul, ringkasan, isi) dengan awalan kata, dan cadangan judul yang mirip bila tidak ada hasil (salah ketik). Butuh ekstensi `pg_trgm` (dibuat oleh migrasi 0004; tersedia di Neon dan Postgres standar).
- Unggah foto: JPG, PNG, atau WebP sampai 4 MB (foto ponsel yang lebih besar diperkecil di browser). Server memeriksa isi berkas, menghapus metadata termasuk lokasi GPS, lalu menyimpan dua ukuran WebP (1600 dan 640 piksel). Foto yang diganti atau dihapus dari berita tidak ikut terhapus dari Blob.
- Pencarian ruang redaksi (`/admin/cari`, semua peran; kotak di menu samping, tombol `/` memfokuskannya): semua berita termasuk draf, lewat teks penuh dengan awalan kata, potongan judul atau alamat, nama penulis, nama topik, atau nomor (`#12`). Hasil memuat cuplikan dengan kata cocok ditandai. Bagian Laporan pembaca dan Pengguna hanya muncul untuk peran yang berhak. Karakter khusus (`%`, `_`, `\`) dicari secara harfiah.
- Pemantauan (`/admin/status`, hanya Redaktur): pemeriksaan database, penyimpanan foto, tugas terjadwal (detak cron), alamat situs, panjang kunci sesi, dan webhook; dan daftar galat yang tertangkap di server (`instrumentation.ts`) dan browser pembaca (`/api/galat`), dikelompokkan menurut sidik jari, dengan jumlah, jejak panggilan, dan tombol tandai selesai. Pesan dan jejak dibersihkan dari email, alamat basis data, parameter kueri, dan rahasia sebelum disimpan. Galat dihapus otomatis 30 hari setelah terakhir muncul (migrasi 0007). Isi `ALERT_WEBHOOK_URL` (https) agar tiap kelompok galat baru mengirim satu ringkasan per 24 jam. Cek ketersediaan: daftarkan `<situs>/api/health` di layanan uptime pilihan Anda (200 `{"ok":true}`, 503 bila database tidak terjangkau). Format pesan webhook untuk Slack dan Discord belum diuji ke layanan aslinya.
- Liputan khusus (`/admin/liputan`, Editor dan Redaktur; migrasi 0008): kumpulan berita tentang satu peristiwa atau tema. Berita dimasukkan lewat kolom Liputan khusus di editor (id sembarang dibuang). Pembaca melihat `/liputan` dan `/liputan/<alamat>` dengan berita terbit diurutkan dari yang paling awal, dan kotak "Bagian N dari M" dengan tautan sebelumnya dan berikutnya di bawah tiap berita anggota. Liputan tanpa berita terbit tidak tampil (404) dan tidak masuk sitemap. Alamat tidak berubah saat judul diganti; menghapus liputan hanya melepas beritanya.
- Cadangan dan ekspor (`/admin/cadangan`, hanya Redaktur): unduh JSON berisi berita, kategori, topik, liputan, beranda, catatan, dan pengguna (tanpa kata sandi, rahasia dan kode pemulihan dua langkah), dengan pilihan riwayat revisi; serta daftar berita CSV (sel berawalan `=`, `+`, `-`, `@` dijinakkan agar tidak jadi rumus). Tidak termasuk foto (hanya alamatnya), laporan pembaca, log audit, dan hitungan kunjungan. Setiap unduhan tercatat di log audit. Alat pemulihan otomatis belum ada.
- Belum ada (sengaja tidak ditampilkan): komentar, buletin, video, halaman Media dan Pengaturan.

## Keamanan login

- Percobaan login dibatasi: 5 kegagalan per akun dan 20 per alamat IP dalam 15 menit. Setelah itu login ditolak, bahkan dengan kata sandi benar, sampai jendela berlalu.
- Verifikasi dua langkah (TOTP, kompatibel dengan Google Authenticator, Aegis, 2FAS) diaktifkan di menu Akun saya. Tersedia 8 kode pemulihan sekali pakai. Rahasia TOTP disimpan terenkripsi (AES-256-GCM, kunci turunan `AUTH_SECRET`), dan satu kode tidak bisa dipakai dua kali.
- Mengganti kata sandi atau memilih Keluar dari perangkat lain mencabut semua sesi lama.
- Isi `REQUIRE_2FA=1` untuk mewajibkan Editor dan Redaktur mengaktifkan dua langkah. Selama belum aktif, mereka hanya bisa membuka halaman Akun saya.
- Bila ponsel Redaktur hilang dan kode pemulihan habis, Redaktur lain bisa mengatur ulang dua langkahnya di halaman Pengguna dan peran. Untuk satu-satunya Redaktur, hapus kolom `totp_enabled` langsung di database Neon.
- Mengganti `AUTH_SECRET` membuat rahasia TOTP yang tersimpan tidak terbaca. Atur ulang dua langkah semua akun bila itu terjadi.

## Menjalankan di komputer sendiri

Butuh Node 22 dan satu database Postgres (disarankan project Neon gratis).

```bash
npm install
cp .env.example .env.local     # isi DATABASE_URL, AUTH_SECRET, SEED_PASSWORD
npm run db:migrate
npm run db:seed                # hanya untuk komputer sendiri: tiga akun dan beberapa berita berlabel [Contoh]
npm run dev
```

Masuk di `/admin/masuk` dengan `redaktur@sigmapost.example`, `editor@sigmapost.example`, atau `penulis@sigmapost.example`, kata sandi sesuai `SEED_PASSWORD`. Hapus berita berlabel [Contoh] dan ganti akun contoh sebelum situs dibuka untuk umum.

## Deploy ke Vercel dengan Neon

Panduan lengkap langkah demi langkah (akun, kode, database, proyek, foto, domain, pemecahan masalah) ada di dokumen "Panduan penerapan Sigma Post ke Vercel". Ringkasnya:

1. Neon: buat project di region Singapore dan salin connection string "Pooled connection" (host mengandung `neon.tech`).
2. Dorong kode ke repositori GitHub privat, lalu impor di Vercel. `vercel.json` memasang fungsi di `sin1` (Hobby hanya boleh satu region).
3. Isi Environment Variables untuk **Production saja** (biarkan Preview kosong agar cabang percobaan tidak menyentuh database produksi): `DATABASE_URL`, `AUTH_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`, dan `REQUIRE_2FA=1`.
4. Storage, buat Blob store berjenis **Public**, hubungkan ke project. `BLOB_READ_WRITE_TOKEN` terisi otomatis. Redeploy.
5. Dari komputer Anda: `npm run db:migrate`, lalu `ADMIN_EMAIL=... ADMIN_NAME=... ADMIN_PASSWORD=... npm run db:seed:prod` (satu akun Redaktur milik Anda, tanpa berita dan akun contoh). Jangan pakai `db:seed` di produksi.
6. Uji: `npm run smoke -- https://alamat-situs-anda`. Titik cek kesehatan: `/api/health`.
7. Cron harian di `vercel.json` memanggil `/api/cron/publish`. Di paket Hobby cron hanya boleh berjalan sehari sekali. Berita terjadwal tetap tayang tepat waktu karena setiap kunjungan ikut menerbitkan yang sudah jatuh tempo.

Vercel Hobby hanya untuk pemakaian pribadi atau nonkomersial menurut ketentuan Vercel. Situs yang menghasilkan uang membutuhkan paket Pro.

## Catatan teknis

- Driver: alamat berisi `neon.tech` memakai driver HTTP Neon. Alamat lain memakai `pg` (untuk Postgres lokal).
- Sesi: cookie `wl-session` (JWT HS256, 12 jam) yang peran penggunanya dibaca ulang dari database di setiap permintaan.
- Penguncian edit: kunci berlaku 5 menit dan diperbarui tiap menit selama editor terbuka. Editor dan Redaktur bisa mengambil alih.
- Isi berita memakai teks biasa: baris kosong memisahkan paragraf, `## ` subjudul, `> ` kutipan, `- ` daftar.
- Batas yang diketahui: halaman pembaca di-cache CDN selama 60 detik (berita baru atau koreksi bisa tertunda sampai semenit), dan folder `.uploads` hanya untuk pengembangan. CSP memakai `'unsafe-inline'` untuk skrip karena nonce tidak cocok dengan halaman yang di-cache; skrip, bingkai, formulir, dan koneksi ke situs lain tetap diblokir. Pembatas login memakai tabel `login_attempts` dan membaca alamat IP dari header `x-forwarded-for` (di Vercel diisi platform).

## Pengujian

- `npm run test:unit`: 90 uji cepat (TOTP sesuai vektor RFC 6238, parser isi, izin peran, pemrosesan foto, foto yatim, pencarian redaksi, pembersihan galat, liputan, cadangan dan CSV). Tidak butuh database.
- `npm run test:e2e`: 81 uji di browser dengan Playwright (pembaca, SEO, topik, penulis, koreksi, log audit, alur admin dari menulis sampai terbit dan hapus, unggah foto, header CSP dan cache, pembersihan foto yatim, pencarian redaksi, pemantauan galat dan webhook, liputan khusus, cadangan, batas percobaan masuk, verifikasi dua langkah).
  Siapkan database kosong (cukup Postgres biasa, atau cabang Neon khusus uji), lalu:
  `DATABASE_URL=... AUTH_SECRET=... SEED_PASSWORD=... npm run db:migrate && npm run db:seed && npm run build`,
  `npx playwright install chromium`, dan `npm run test:e2e` dengan `SEED_PASSWORD` yang sama.
  Jangan arahkan uji ini ke database produksi: uji membuat dan menghapus berita, mengganti kata sandi sementara, dan mengaktifkan 2FA pada akun contoh.
- `.github/workflows/ci.yml` menjalankan semuanya di GitHub Actions dengan Postgres sekali pakai. Tidak ada rahasia yang dibutuhkan.

## Memperbarui database yang sudah berjalan

Migrasi hanya menambah tabel dan kolom, tidak mengubah atau menghapus data. Untuk versi ini jalankan `npm run db:migrate` sekali (menambah `0003_topik_audit_koreksi`: tabel `tags`, `article_tags`, `audit_log`, kolom `users.bio` dan `articles.correction_at`). Koreksi lama yang sudah terisi tetap tampil di `/koreksi`, dengan tanggal memakai waktu terakhir berita diubah sampai catatannya disimpan ulang.
Uji browser meninggalkan verifikasi dua langkah aktif pada akun Redaktur contoh, jadi jalankan di database kosong setiap kali.
