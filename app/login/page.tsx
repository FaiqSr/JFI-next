"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { EntryLogo } from "@/components/entry/layout/PageHeader";

const DASHBOARD_DENIED = "Akun ini tidak memiliki izin akses ke dashboard.";
const ENTRY_DENIED = "Akun ini tidak memiliki izin akses ke aplikasi pencatatan produksi.";

/** Shared login page for both areas. */
export default function LoginPage() {
  const router = useRouter();
  const { status, user, signIn } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already signed in -> go to the correct area.
  useEffect(() => {
    if (status !== "loggedIn" || !user) return;
    if (hasPermission(user, PERM.DASHBOARD_ACCESS)) router.replace("/dashboard");
    else if (hasPermission(user, PERM.PRODUCTION_ENTRY_ACCESS)) router.replace("/entry");
  }, [status, user, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!username.trim() || !password) {
      setError("Nama pengguna dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    const result = await signIn(username.trim(), password);
    setSubmitting(false);

    if (!result.ok || !result.user) {
      setError(result.error ?? "Gagal masuk. Periksa kembali nama pengguna dan kata sandi.");
      return;
    }

    const me = result.user;
    const canDashboard = hasPermission(me, PERM.DASHBOARD_ACCESS);
    const canEntry = hasPermission(me, PERM.PRODUCTION_ENTRY_ACCESS);

    if (canDashboard) {
      router.replace("/dashboard");
      return;
    }
    if (canEntry) {
      router.replace("/entry");
      return;
    }
    setNotice(DASHBOARD_DENIED);
    setError(ENTRY_DENIED);
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center bg-[#F9F9F9] px-5">
      <div className="flex w-full flex-col items-center justify-center">
        <EntryLogo size={200} />
        <span className="mt-4 rounded-full bg-white px-5 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-zinc-700 shadow-sm">
          Work Sheet
        </span>

        <div className="my-6 flex w-64 items-center">
          <div className="h-px flex-1 bg-slate-300" />
          <span className="mx-2 h-2 w-2 rounded-full bg-amber-400" />
          <div className="h-px flex-1 bg-slate-300" />
        </div>

        <form onSubmit={handleSubmit} className="card w-full">
          <h1 className="mb-4 text-lg font-bold text-zinc-900">Masuk</h1>

          {error ? (
            <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-600">
              {error}
            </div>
          ) : null}
          {!error && notice ? (
            <div role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-700">
              {notice}
            </div>
          ) : null}

          <div className="flex flex-col gap-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Nama pengguna</span>
              <input
                type="text"
                className="input-field"
                placeholder="Masukkan nama pengguna"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Kata sandi</span>
              <input
                type="password"
                className="input-field"
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            <button type="submit" disabled={submitting} className="entry-btn-primary">
              {submitting ? "Memproses..." : "Masuk"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
