# Sigma Post

Situs berita dengan tampilan biru muda dan ruang redaksi. Next.js (App Router), TypeScript, Neon Postgres lewat Drizzle ORM, dideploy di Vercel.

Arah desain ada di `DESIGN.md`. Logo Sigma Post bersifat sementara.

## Isi

- Pembaca: beranda, Terkini, kategori, artikel, pencarian, mode gelap, kontrol ukuran teks, berbagi ke WhatsApp.
- Ruang redaksi (`/admin`): daftar berita, editor dengan riwayat revisi, catatan internal, penguncian edit, notifikasi, jadwal tayang, pengaturan beranda, pengguna dan peran.
- Peran: Penulis, Editor, Redaktur. Tabel hak ada di halaman Pengguna dan peran.
- SEO: `/sitemap.xml`, `/robots.txt`, umpan RSS di `/feed.xml`, tautan kanonis, Open Graph, dan data terstruktur `NewsArticle` di tiap berita. Halaman admin dan hasil pencarian tidak diindeks. Pastikan `NEXT_PUBLIC_SITE_URL` berisi alamat produksi, karena semua alamat penuh diambil dari sana. Setelah situs tayang, daftarkan `/sitemap.xml` di Google Search Console.
- Unggah foto: JPG, PNG, atau WebP sampai 4 MB (foto ponsel yang lebih besar diperkecil di browser). Server memeriksa isi berkas, menghapus metadata termasuk lokasi GPS, lalu menyimpan dua ukuran WebP (1600 dan 640 piksel). Foto yang diganti atau dihapus dari berita tidak ikut terhapus dari Blob.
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
npm run db:seed                # tiga akun dan beberapa berita berlabel [Contoh]
npm run dev
```

Masuk di `/admin/masuk` dengan `redaktur@sigmapost.example`, `editor@sigmapost.example`, atau `penulis@sigmapost.example`, kata sandi sesuai `SEED_PASSWORD`. Hapus berita berlabel [Contoh] dan ganti akun contoh sebelum situs dibuka untuk umum.

## Deploy ke Vercel dengan Neon

1. Buat project di Neon, salin connection string "Pooled connection" (host mengandung `neon.tech`).
2. Dorong folder ini ke repositori GitHub, lalu impor di Vercel.
3. Di Vercel, Settings, Environment Variables, isi untuk Production dan Preview:
   - `DATABASE_URL`: connection string Neon
   - `AUTH_SECRET`: hasil `openssl rand -base64 32`
   - `CRON_SECRET`: string acak panjang
   - `NEXT_PUBLIC_SITE_URL`: alamat situs, misalnya `https://situsanda.vercel.app`
4. Di Vercel, buka Storage, buat Blob store, lalu hubungkan ke project ini. Vercel mengisi `BLOB_READ_WRITE_TOKEN` otomatis. Tanpa langkah ini unggah foto ditolak di produksi dengan pesan yang jelas.
5. Dari komputer Anda, jalankan migrasi dan seed ke database Neon: isi `.env.local` dengan `DATABASE_URL` Neon dan `SEED_PASSWORD`, lalu `npm run db:migrate` dan `npm run db:seed`.
6. Deploy. Cron harian di `vercel.json` memanggil `/api/cron/publish`. Di paket Hobby, cron hanya boleh berjalan sehari sekali. Berita terjadwal tetap tayang tepat waktu karena setiap kunjungan ke situs ikut menerbitkan yang sudah jatuh tempo. Cron menjadi cadangan saat situs sepi.

## Catatan teknis

- Driver: alamat berisi `neon.tech` memakai driver HTTP Neon. Alamat lain memakai `pg` (untuk Postgres lokal).
- Sesi: cookie `wl-session` (JWT HS256, 12 jam) yang peran penggunanya dibaca ulang dari database di setiap permintaan.
- Penguncian edit: kunci berlaku 5 menit dan diperbarui tiap menit selama editor terbuka. Editor dan Redaktur bisa mengambil alih.
- Isi berita memakai teks biasa: baris kosong memisahkan paragraf, `## ` subjudul, `> ` kutipan, `- ` daftar.
- Batas yang diketahui: belum ada unggah berkas dan tidak ada uji otomatis di dalam repo. Pembatas login memakai tabel `login_attempts` dan membaca alamat IP dari header `x-forwarded-for` (di Vercel diisi platform).
