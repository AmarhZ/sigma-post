export function Flash({ f }: { f: { kind: "ok" | "err"; text: string } | null }) {
  if (!f) return null;
  return (
    <div className={`banner ${f.kind}`} role={f.kind === "err" ? "alert" : "status"}>
      {f.kind === "err" ? "Gagal. " : "Berhasil. "}
      {f.text}
    </div>
  );
}
