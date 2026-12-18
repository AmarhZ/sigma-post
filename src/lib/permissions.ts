export type Role = "penulis" | "editor" | "redaktur";

export const ROLES: { id: Role; label: string; note: string }[] = [
  { id: "penulis", label: "Penulis", note: "Menulis berita, mengedit tulisan sendiri, mengajukan review." },
  { id: "editor", label: "Editor", note: "Mengedit semua berita, menyetujui, menerbitkan, menjadwalkan." },
  { id: "redaktur", label: "Redaktur", note: "Semua hak Editor, ditambah menghapus berita, mengatur beranda, mengelola pengguna." },
];

export const PERMISSIONS: { id: string; label: string; roles: Role[] }[] = [
  { id: "write", label: "Menulis berita baru", roles: ["penulis", "editor", "redaktur"] },
  { id: "editOwn", label: "Mengedit tulisan sendiri", roles: ["penulis", "editor", "redaktur"] },
  { id: "requestReview", label: "Mengajukan review", roles: ["penulis", "editor", "redaktur"] },
  { id: "editAny", label: "Mengedit tulisan orang lain", roles: ["editor", "redaktur"] },
  { id: "publish", label: "Menerbitkan dan mengembalikan ke draf", roles: ["editor", "redaktur"] },
  { id: "schedule", label: "Menjadwalkan tayang", roles: ["editor", "redaktur"] },
  { id: "takeover", label: "Mengambil alih berita yang sedang dikunci", roles: ["editor", "redaktur"] },
  { id: "delete", label: "Menghapus berita", roles: ["redaktur"] },
  { id: "homepage", label: "Mengatur beranda", roles: ["redaktur"] },
  { id: "users", label: "Mengelola pengguna dan peran", roles: ["redaktur"] },
  { id: "backup", label: "Mengunduh cadangan dan ekspor data", roles: ["redaktur"] },
  { id: "status", label: "Melihat status sistem dan galat", roles: ["redaktur"] },
  { id: "series", label: "Mengelola liputan khusus", roles: ["editor", "redaktur"] },
  { id: "reports", label: "Menangani laporan kesalahan dari pembaca", roles: ["editor", "redaktur"] },
  { id: "analytics", label: "Melihat analitik pembaca", roles: ["editor", "redaktur"] },
  { id: "audit", label: "Melihat log audit", roles: ["redaktur"] },
];

export function can(role: string, permission: string): boolean {
  const p = PERMISSIONS.find((x) => x.id === permission);
  return !!p && p.roles.includes(role as Role);
}

export function roleLabel(role: string): string {
  return ROLES.find((r) => r.id === role)?.label ?? role;
}

export function canEditArticle(role: string, userId: number, authorId: number | null): boolean {
  if (can(role, "editAny")) return true;
  return can(role, "editOwn") && authorId === userId;
}
