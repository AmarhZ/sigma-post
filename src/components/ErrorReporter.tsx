"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client";

/** Menangkap galat JavaScript yang lolos di browser pembaca dan melaporkannya ke redaksi. Tidak menampilkan apa pun. */
export function ErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportClientError(e.message || String(e.error ?? ""), e.error instanceof Error ? (e.error.stack ?? "") : "");
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason;
      reportClientError(r instanceof Error ? r.message : String(r ?? ""), r instanceof Error ? (r.stack ?? "") : "");
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
