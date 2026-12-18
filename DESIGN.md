# DESIGN.md: Sigma Post

Sumber arah: desain yang disetujui pemilik di kanvas desain (Beranda, Artikel, Kategori, Pencarian, Admin). Berkas ini mencatat keputusannya sebagai data untuk kode.

Reading this as: news portal for Indonesian readers, in a calm editorial style, dial ENERGY 1 / RHYTHM 2 / MOTION 1.

## Arah

- Pembaca datang untuk membaca. Huruf serif besar untuk judul dan isi berita, huruf sans untuk antarmuka.
- Satu berita utama per layar. Tidak ada carousel.
- Biru muda adalah warna merek, dipakai di bilah navigasi dan tint latar. Aksen aksi adalah biru tua #0369A1, hanya pada tombol utama dan tautan.
- Satu motif identitas: gelombang dari logo. Dipakai pada logo dan pada garis atas judul seksi (aturan tebal ala koran).

## Token

| Token | Terang | Gelap |
|---|---|---|
| surface | #FFFFFF | #0E1B2A |
| surface-2 | #F0F9FF | #122437 |
| tint | #E0F2FE | #17304A |
| line | #BAE6FD | #25435F |
| ink | #0B2540 | #E8F1F8 |
| ink-2 | #2F4A63 | #BCD0E2 |
| muted | #4A6076 | #9DB4C9 |
| accent-text | #0369A1 | #7DD3FC |
| field | #5E86A8 | #7FA6C7 |
| nav-bg | #7DD3FC | #12354F |

Tombol utama: latar #0369A1, teks putih (terang); latar #7DD3FC, teks #0B2540 (gelap).

## Tipografi

- Newsreader (serif): judul, isi artikel. Plus Jakarta Sans: antarmuka. Alasan: berita panjang butuh serif yang nyaman dibaca, antarmuka butuh sans yang jelas di ukuran kecil.
- Ukuran isi artikel 20px, tinggi baris 1.75. Pembaca bisa memperbesar lewat kontrol A- dan A+.

## Bentuk

- Radius: 4px untuk kolom isian dan tombol, 8px untuk panel. Tidak ada kapsul.
- Tanpa bayangan, tanpa glow, tanpa gradien, tanpa kaca buram. Pemisah memakai garis 1px.
- Target sentuh minimal 44px.

## Foto di isi berita dan kartu berbagi

- Foto isi: lebar penuh kolom 680px, radius 8px, keterangan 13px warna muted di bawahnya. Selalu punya teks alternatif; tanpa itu berita tidak bisa terbit.
- Kartu berbagi (1200x630): latar tint, bilah biru muda dengan nama situs, aturan biru tua pendek di atas judul Newsreader tebal, garis 1px dan baris kategori dan tanggal di bawah. Tanpa gradien atau bayangan.

## Analitik

- Grafik batang satu warna (aksen), batang tipis dengan ujung atas membulat 4px, grid dan sumbu redup, tanpa legenda karena hanya satu seri. Sorotan batang memakai warna tinta. Tabel data tersedia sebagai pengganti.
- Sumber dan kategori memakai batang mendatar dengan label langsung dan angka tertulis; tidak ada palet kategorikal karena identitas dibawa oleh label.

## Laporan pembaca

- Formulir tertutup secara bawaan (`details`), satu kolom, lebar 680px seperti isi berita, tombol 44px. Hanya jenis dan uraian yang wajib; email boleh kosong dan alasannya dijelaskan di bawah kolomnya.
- Kotak masuk redaksi: daftar tanpa kartu, garis pemisah 1.5px, tiga tindakan per laporan (Buka di editor, Sudah ditindaklanjuti, Tolak), lencana jumlah laporan baru di menu.

## Pencarian redaksi dan status

- Kotak cari di menu samping: kolom biasa dengan placeholder "Cari (tekan /)", tanpa ikon tambahan. Hasil berupa daftar dengan garis pemisah, kata cocok memakai `mark` dengan kontras AA.
- Halaman Status: baris pemeriksaan dengan label teks "Baik" atau "Perlu dicek" (tidak hanya warna), bingkai 1.5px, tanpa bayangan. Lencana menu menghitung kelompok galat baru dalam 24 jam. Jejak panggilan dilipat dalam `details`.

## Liputan khusus

- Halaman liputan: judul 40px, deskripsi 18px, daftar bernomor besar (serif, warna aksen) dengan garis pemisah 1.5px, lebar baca 760px, tanpa kartu dan bayangan. Urutan dari yang paling awal.
- Kotak di bawah berita: bingkai 1.5px, sudut 6px, kicker "Liputan khusus", posisi "Bagian N dari M", tautan sebelumnya dan berikutnya setinggi 44px.

## Gerak

MOTION 1: hanya perubahan warna pada hover dan fokus. Tidak ada animasi berulang. `prefers-reduced-motion` dihormati.

## Aturan isi

- Tidak ada tanda pisah panjang (em dash) di teks apa pun.
- Tidak ada angka, nama, atau kutipan karangan. Data contoh di basis data diberi label "[Contoh]" dan dibuat oleh `npm run db:seed`.
- Tidak ada tautan atau kontrol tanpa fungsi. Fitur yang belum dibuat (media, komentar, buletin, video) tidak muncul di navigasi.
