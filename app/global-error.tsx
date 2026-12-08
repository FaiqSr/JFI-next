"use client";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id" className="h-full">
      <body className="flex min-h-full items-center justify-center bg-slate-50 px-5 text-slate-900 antialiased">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-extrabold text-slate-900">Aplikasi mengalami kendala</h1>
          <p className="text-sm text-slate-500">
            {error.message || "Terjadi kesalahan sistem. Silakan muat ulang halaman."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-bold text-white hover:bg-slate-800"
          >
            Muat Ulang
          </button>
        </div>
      </body>
    </html>
  );
}
