"use client";

import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-5">
      <div className="card-panel w-full max-w-md space-y-4 p-6 text-center">
        <p className="eyebrow">Terjadi Kesalahan</p>
        <h1 className="text-lg font-extrabold text-slate-900">Halaman gagal dimuat</h1>
        <p className="text-sm text-slate-500">
          {error.message || "Terjadi kendala tak terduga. Silakan coba muat ulang."}
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button type="button" onClick={reset} className="btn btn-primary btn-primary-size">
            Coba Lagi
          </button>
          <Link href="/" className="btn btn-secondary btn-default">
            Ke Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
