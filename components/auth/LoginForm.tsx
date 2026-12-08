"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";

const DASHBOARD_DENIED = "Akun ini tidak memiliki izin akses ke dashboard";
const ENTRY_DENIED = "Akun ini tidak memiliki izin akses ke aplikasi pencatatan produksi";

export function LoginForm() {
  const router = useRouter();
  const { status, user, signIn } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      setError("Nama pengguna dan kata sandi wajib diisi");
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
    if (hasPermission(me, PERM.DASHBOARD_ACCESS)) {
      router.replace("/dashboard");
      router.refresh();
      return;
    }
    if (hasPermission(me, PERM.PRODUCTION_ENTRY_ACCESS)) {
      router.replace("/entry");
      router.refresh();
      return;
    }
    setNotice(DASHBOARD_DENIED);
    setError(ENTRY_DENIED);
  }

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-neutral-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <Image
            src="/assets/jfi-logo.png"
            alt="Logo Jeil Fajar Indonesia"
            width={40}
            height={40}
            className="size-10 shrink-0 object-contain"
            priority
          />
          <div>
            <p className="text-base font-semibold leading-tight text-neutral-900">
              Jeil Fajar Indonesia
            </p>
            <p className="text-xs text-neutral-500">Sistem tracking produksi</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card-panel p-6">
          <div className="mb-5">
            <h1 className="text-lg font-medium text-neutral-900">Masuk ke akun</h1>
            <p className="mt-1 text-sm text-neutral-500">
              Gunakan akun operator atau pengawas Anda
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          ) : null}
          {!error && notice ? (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800"
            >
              {notice}
            </div>
          ) : null}

          <div className="flex flex-col gap-4">
            <label className="field">
              <span className="field-label">Nama pengguna</span>
              <input
                type="text"
                className="field-input"
                placeholder="Nama pengguna"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </label>
            <label className="field">
              <span className="field-label">Kata sandi</span>
              <input
                type="password"
                className="field-input"
                placeholder="Kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary mt-1 h-10 w-full"
            >
              {submitting ? "Memproses..." : "Masuk"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
