import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-5">
      <div className="card-panel w-full max-w-md space-y-4 p-6 text-center">
        <p className="eyebrow">404</p>
        <h1 className="text-lg font-extrabold text-slate-900">Halaman tidak ditemukan</h1>
        <p className="text-sm text-slate-500">
          Alamat yang Anda buka tidak tersedia atau telah dipindahkan.
        </p>
        <div className="pt-2">
          <Link href="/" className="btn btn-primary btn-primary-size">
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
