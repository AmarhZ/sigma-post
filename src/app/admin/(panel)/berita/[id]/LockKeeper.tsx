"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { touchLock } from "../../../actions";

/** Menjaga kunci edit tetap hidup selama editor terbuka. Kunci kedaluwarsa 5 menit setelah tab ditutup. */
export function LockKeeper({ id }: { id: number }) {
  const router = useRouter();
  useEffect(() => {
    let stop = false;
    async function tick() {
      const ok = await touchLock(id).catch(() => true);
      if (!ok && !stop) router.refresh();
    }
    tick();
    const t = setInterval(tick, 60_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [id, router]);
  return null;
}
