"use client";

import { useState } from "react";
import { useSession } from "@/lib/client/auth/session";
import { updateProfile } from "@/lib/client/api/auth";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";

export function DashboardProfileView() {
  const { user, setUser } = useSession();
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);
    setSuccess(null);

    const patch: { full_name?: string; password?: string } = {};
    if (fullName.trim() && fullName.trim() !== user?.full_name) patch.full_name = fullName.trim();

    if (password) {
      if (password.length < 8) {
        setError("Kata sandi baru minimal 8 karakter");
        return;
      }
      if (password !== confirm) {
        setError("Konfirmasi kata sandi tidak cocok");
        return;
      }
      patch.password = password;
    }

    if (Object.keys(patch).length === 0) {
      setError("Tidak ada perubahan untuk disimpan");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateProfile(patch);
      setUser(updated);
      setPassword("");
      setConfirm("");
      setSuccess("Profil berhasil diperbarui");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui profil");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="animate-rise flex max-w-2xl flex-col gap-6">
      <ModuleHeader
        title="Profil saya"
        badge={user?.role_name}
        description="Kelola nama lengkap dan kata sandi akun Anda"
      />

      {success ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <section className="card-panel divide-y divide-neutral-100">
        <div className="p-5">
          <h2 className="text-sm font-medium text-neutral-900">Informasi akun</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="field-label" htmlFor="username">
                Username
              </label>
              <input
                id="username"
                value={user?.username ?? ""}
                readOnly
                disabled
                className="field-input font-mono"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="role">
                Role
              </label>
              <input
                id="role"
                value={user?.role_name ?? ""}
                readOnly
                disabled
                className="field-input"
              />
            </div>
            <div className="field sm:col-span-2">
              <label className="field-label" htmlFor="fullName">
                Nama lengkap
              </label>
              <input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="field-input"
              />
            </div>
          </div>
        </div>

        <div className="p-5">
          <h2 className="text-sm font-medium text-neutral-900">Ganti kata sandi</h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Kosongkan bila tidak ingin mengganti kata sandi
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="field-label" htmlFor="password">
                Kata sandi baru
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field-input"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="confirm">
                Konfirmasi kata sandi
              </label>
              <input
                id="confirm"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="field-input"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end bg-neutral-50/70 px-5 py-3.5">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn btn-primary btn-default"
          >
            {saving ? "Menyimpan..." : "Simpan perubahan"}
          </button>
        </div>
      </section>
    </div>
  );
}
