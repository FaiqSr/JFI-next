"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/client/auth/session";
import { updateProfile } from "@/lib/client/api/auth";
import { PageHeader } from "@/components/entry/layout/PageHeader";
import { FormCard } from "@/components/entry/layout/FormCard";
import { SuccessBanner, ErrorBanner } from "@/components/entry/layout/Banners";

/** Profile: read-only account info, change name, change password (>= 8). */
export default function ProfilePage() {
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
    <div className="w-full">
      <PageHeader
        title="Profil Saya"
        eyebrow="Akun"
        subtitle="Kelola informasi akun dan sandi."
        action={
          <Link
            href="/entry"
            className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Kembali
          </Link>
        }
      />

      <div className="space-y-4">
        {success ? <SuccessBanner message={success} /> : null}
        {error ? <ErrorBanner message={error} /> : null}

        <FormCard title="Informasi Akun">
          <div className="col-span-1">
            <label className="mb-1 block text-xs font-medium text-zinc-600">Username</label>
            <input
              value={user?.username ?? ""}
              readOnly
              className="w-full rounded-lg border border-zinc-300 bg-zinc-100 px-3 py-2 font-mono text-sm text-zinc-500"
            />
          </div>
          <div className="col-span-1">
            <label className="mb-1 block text-xs font-medium text-zinc-600">Role</label>
            <input
              value={user?.role_name ?? ""}
              readOnly
              className="w-full rounded-lg border border-zinc-300 bg-zinc-100 px-3 py-2 text-sm text-zinc-500"
            />
          </div>
          <div className="col-span-1 sm:col-span-2">
            <label htmlFor="fullName" className="mb-1 block text-xs font-medium text-zinc-600">
              Nama Lengkap
            </label>
            <input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
            />
          </div>
        </FormCard>

        <FormCard title="Ganti Sandi">
          <div className="col-span-1">
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-zinc-600">
              Password Baru
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
            />
          </div>
          <div className="col-span-1">
            <label htmlFor="confirm" className="mb-1 block text-xs font-medium text-zinc-600">
              Konfirmasi
            </label>
            <input
              id="confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
            />
          </div>
          <p className="col-span-1 text-xs text-zinc-500 sm:col-span-2">Kosongkan bila tidak ingin mengganti sandi.</p>
        </FormCard>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
        >
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </div>
    </div>
  );
}
