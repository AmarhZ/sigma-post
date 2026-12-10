# Sigma Post

Situs berita dengan tampilan biru muda dan ruang redaksi. Next.js (App Router), TypeScript, Neon Postgres lewat Drizzle ORM, dideploy di Vercel.

Arah desain ada di `DESIGN.md`. Logo Sigma Post bersifat sementara.

## Isi

- Pembaca: beranda, Terkini, kategori, artikel, pencarian, mode gelap, kontrol ukuran teks, berbagi ke WhatsApp.
- Ruang redaksi (`/admin`): daftar berita, editor dengan riwayat revisi, catatan internal, penguncian edit, notifikasi, jadwal tayang, pengaturan beranda, pengguna dan peran.
- Peran: Penulis, Editor, Redaktur. Tabel hak ada di halaman Pengguna dan peran.
- Belum ada (sengaja tidak ditampilkan): unggah foto, komentar, buletin, video, halaman Media dan Pengaturan.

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
4. Dari komputer Anda, jalankan migrasi dan seed ke database Neon: isi `.env.local` dengan `DATABASE_URL` Neon dan `SEED_PASSWORD`, lalu `npm run db:migrate` dan `npm run db:seed`.
5. Deploy. Cron harian di `vercel.json` memanggil `/api/cron/publish`. Di paket Hobby, cron hanya boleh berjalan sehari sekali. Berita terjadwal tetap tayang tepat waktu karena setiap kunjungan ke situs ikut menerbitkan yang sudah jatuh tempo. Cron menjadi cadangan saat situs sepi.

## Catatan teknis

- Driver: alamat berisi `neon.tech` memakai driver HTTP Neon. Alamat lain memakai `pg` (untuk Postgres lokal).
- Sesi: cookie `wl-session` (JWT HS256, 12 jam) yang peran penggunanya dibaca ulang dari database di setiap permintaan.
- Penguncian edit: kunci berlaku 5 menit dan diperbarui tiap menit selama editor terbuka. Editor dan Redaktur bisa mengambil alih.
- Isi berita memakai teks biasa: baris kosong memisahkan paragraf, `## ` subjudul, `> ` kutipan, `- ` daftar.
- Batas yang diketahui: belum ada pembatasan percobaan login, belum ada unggah berkas, tidak ada uji otomatis.
