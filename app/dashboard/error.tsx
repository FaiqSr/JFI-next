"use client";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="card-panel mx-auto my-8 max-w-lg space-y-3 p-6">
      <p className="eyebrow">Kesalahan Dashboard</p>
      <h2 className="text-base font-extrabold text-slate-900">Gagal menampilkan halaman</h2>
      <p className="text-sm text-slate-500">
        {error.message || "Terjadi gangguan saat memuat data dashboard."}
      </p>
      <button type="button" onClick={reset} className="btn btn-primary btn-primary-size">
        Coba Lagi
      </button>
    </div>
  );
}
