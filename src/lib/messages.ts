const OK: Record<string, string> = {
  disimpan: "Perubahan disimpan.",
  profil: "Profil disimpan.",
  review: "Berita diajukan untuk review. Editor dan Redaktur diberi tahu.",
  terbit: "Berita terbit.",
  jadwal: "Berita dijadwalkan.",
  batal: "Jadwal dibatalkan. Berita kembali menjadi draf.",
  draf: "Berita dikembalikan ke draf.",
  pulih: "Versi dipulihkan dan disimpan sebagai revisi baru.",
  catatan: "Catatan ditambahkan.",
  diambil: "Anda mengambil alih berita ini.",
  dihapus: "Berita dihapus.",
  "laporan-selesai": "Laporan ditandai sudah ditindaklanjuti.",
  "laporan-ditolak": "Laporan ditolak.",
  "liputan-dibuat": "Liputan khusus dibuat.",
  "liputan-diubah": "Liputan khusus diperbarui.",
  "liputan-dihapus": "Liputan khusus dihapus. Beritanya tetap ada dan dilepas dari liputan itu.",
  "galat-selesai": "Galat ditandai selesai.",
  "galat-dibersihkan": "Galat yang selesai dihapus.",
  dibuat: "Pengguna dibuat.",
  diubah: "Pengguna diperbarui.",
  "semua-keluar": "Semua perangkat lain sudah dikeluarkan. Perangkat ini tetap masuk.",
  "dua-langkah-mati": "Verifikasi dua langkah dimatikan.",
  "dua-langkah-diatur-ulang": "Verifikasi dua langkah pengguna itu diatur ulang dan semua sesinya dicabut.",
};

const ERR: Record<string, string> = {
  akses: "Peran Anda tidak punya hak untuk tindakan ini.",
  terkunci: "Berita ini sedang dibuka orang lain. Perubahan Anda belum disimpan.",
  "sudah-terbit": "Berita yang sudah terbit atau terjadwal hanya bisa diubah Editor atau Redaktur.",
  "url-foto": "Alamat foto harus diawali http:// atau https://, atau berasal dari unggahan.",
  judul: "Isi judul dulu sebelum mengajukan review.",
  "belum-lengkap": "Daftar periksa belum lengkap. Lengkapi butir yang belum centang.",
  waktu: "Pilih waktu tayang yang valid dan belum lewat.",
  revisi: "Versi yang dipilih tidak ditemukan.",
  "catatan-kosong": "Catatan tidak boleh kosong.",
  status: "Hanya berita berstatus draf atau review yang bisa dijadwalkan.",
  pilihan: "Pilihan Redaksi harus berisi tepat 4 berita berbeda.",
  "belum-terbit": "Berita utama dan Pilihan Redaksi hanya boleh berisi berita yang sudah terbit.",
  data: "Data tidak lengkap. Nama, email valid, peran, dan kata sandi minimal 10 karakter wajib diisi.",
  email: "Email itu sudah terdaftar.",
  "galat-tidak-ada": "Galat itu tidak ditemukan atau sudah ditandai.",
  "judul-pendek": "Judul liputan minimal 3 karakter.",
  "judul-panjang": "Judul liputan maksimal 100 karakter.",
  "judul-tanpa-huruf": "Judul liputan harus memuat huruf atau angka latin.",
  "deskripsi-panjang": "Deskripsi maksimal 400 karakter.",
  "liputan-tidak-ada": "Liputan itu tidak ditemukan.",
  "laporan-tidak-ada": "Laporan itu tidak ditemukan atau sudah ditangani orang lain.",
  diri: "Anda tidak bisa mengubah peran atau status akun Anda sendiri.",
  ditolak: "Peran Anda tidak punya akses ke halaman itu.",
  wajib: "Peran Anda wajib mengaktifkan verifikasi dua langkah sebelum memakai ruang redaksi.",
};

export function flash(sp: { ok?: string; err?: string; akses?: string }): { kind: "ok" | "err"; text: string } | null {
  if (sp.err && ERR[sp.err]) return { kind: "err", text: ERR[sp.err] };
  if (sp.akses === "ditolak") return { kind: "err", text: ERR.ditolak };
  if (sp.ok && OK[sp.ok]) return { kind: "ok", text: OK[sp.ok] };
  return null;
}
