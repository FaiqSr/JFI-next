"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { updateProfile } from "@/lib/client/api/auth";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";

/** Profile: read-only account info, change full name, change password (>= 8). */
export default function DashboardProfilePage() {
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
        setError("Password baru minimal 8 karakter.");
        return;
      }
      if (password !== confirm) {
        setError("Konfirmasi password tidak cocok.");
        return;
      }
      patch.password = password;
    }

    if (Object.keys(patch).length === 0) {
      setError("Tidak ada perubahan untuk disimpan.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateProfile(patch);
      setUser(updated);
      setPassword("");
      setConfirm("");
      setSuccess("Profil berhasil diperbarui.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui profil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <ModuleHeader
        icon={UserRound}
        title="Profil Saya"
        description="Kelola nama lengkap dan sandi akun Anda."
        eyebrow="Pengaturan · Akun"
      />

      {success ? (
        <div className="card-panel animate-rise border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-700">
          {success}
        </div>
      ) : null}
      {error ? (
        <div className="card-panel animate-rise border-red-200 bg-red-50 px-5 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      ) : null}

      <section className="card-panel animate-rise overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <h3 className="text-sm font-extrabold tracking-tight text-slate-900">Informasi Akun</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <div className="field">
            <label className="field-label" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              value={user?.username ?? ""}
              readOnly
              className="field-input font-mono text-slate-500"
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
              className="field-input text-slate-500"
            />
          </div>
          <div className="field sm:col-span-2">
            <label className="field-label" htmlFor="fullName">
              Nama Lengkap
            </label>
            <input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="field-input"
            />
          </div>
        </div>
      </section>

      <section className="card-panel animate-rise overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <h3 className="text-sm font-extrabold tracking-tight text-slate-900">Ganti Sandi</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <div className="field">
            <label className="field-label" htmlFor="password">
              Password Baru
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
              Konfirmasi
            </label>
            <input
              id="confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="field-input"
            />
          </div>
          <p className="text-xs text-slate-500 sm:col-span-2">
            Kosongkan bila tidak ingin mengganti sandi.
          </p>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="btn btn-primary btn-primary-size"
        >
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </div>
    </div>
  );
}
