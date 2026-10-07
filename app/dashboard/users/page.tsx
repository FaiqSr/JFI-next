"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createUser,
  deleteUser,
  getPermissionOverrides,
  listPermissions,
  listRoles,
  listUsers,
  setPermissionOverrides,
  updateUser,
} from "@/lib/client/auth";
import type { AuthUser, Pagination, Permission, Role } from "@/lib/client/types";
import { ChevronLeft, ChevronRight, KeyRound, Pencil, Search, Trash2, Users } from "lucide-react";
import { ModuleHeader } from "@/components/dashboard/ModuleHeader";
import { Modal, ConfirmDialog } from "@/components/dashboard/Dialog";

const PAGE_SIZE = 20;

/** Segmented Deny / None / Allow toggle for one permission code. */
function OverrideToggle({
  value,
  onChange,
}: {
  value: "ALLOW" | "DENY" | "";
  onChange: (effect: "ALLOW" | "DENY" | "") => void;
}) {
  const options: { effect: "DENY" | "" | "ALLOW"; label: string; active: string }[] = [
    { effect: "DENY", label: "Deny", active: "bg-red-600 text-white border-red-600" },
    { effect: "", label: "None", active: "bg-slate-700 text-white border-slate-700" },
    { effect: "ALLOW", label: "Allow", active: "bg-emerald-600 text-white border-emerald-600" },
  ];
  return (
    <div className="inline-flex shrink-0 overflow-hidden rounded-lg border border-zinc-300">
      {options.map((option) => {
        const isActive = value === option.effect;
        return (
          <button
            key={option.effect || "none"}
            type="button"
            onClick={() => onChange(option.effect)}
            aria-pressed={isActive}
            className={`px-2.5 py-1 text-xs font-semibold transition-colors duration-100 ${
              isActive
                ? option.active
                : "border-l border-zinc-200 bg-white text-zinc-600 first:border-l-0 hover:bg-zinc-100"
            } ${isActive ? "border-l first:border-l-0" : ""}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** One Deny/None/Allow row for a permission code. */
function OverrideRow({
  code,
  description,
  value,
  onChange,
}: {
  code: string;
  description: string;
  value: "ALLOW" | "DENY" | "";
  onChange: (effect: "ALLOW" | "DENY" | "") => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2">
      <div className="min-w-0">
        <p className="font-mono text-xs text-zinc-800">{code}</p>
        <p className="truncate text-[11px] text-zinc-500">{description}</p>
      </div>
      <OverrideToggle value={value} onChange={onChange} />
    </div>
  );
}

/** Area rules (per-area access/CRUD) grouped above the remaining permissions. */
function PermissionOverrideGroups({
  overrides,
  setOverrides,
  descriptions,
}: {
  overrides: Record<string, "ALLOW" | "DENY" | "">;
  setOverrides: React.Dispatch<React.SetStateAction<Record<string, "ALLOW" | "DENY" | "">>>;
  descriptions: Record<string, string>;
}) {
  const { area, other } = useMemo(() => {
    const codes = Object.keys(overrides);
    const areaCodes = codes.filter((code) => /^production:(ring-[123]|djg|se|gnm):/.test(code));
    const otherCodes = codes.filter((code) => !areaCodes.includes(code));
    return { area: areaCodes, other: otherCodes };
  }, [overrides]);

  const setOne = (code: string) => (effect: "ALLOW" | "DENY" | "") =>
    setOverrides((prev) => ({ ...prev, [code]: effect }));

  const renderRow = (code: string) => (
    <OverrideRow
      key={code}
      code={code}
      description={descriptions[code] ?? ""}
      value={overrides[code] ?? ""}
      onChange={setOne(code)}
    />
  );

  return (
    <div className="space-y-4">
      {area.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Akses Area Produksi
          </p>
          {area.map(renderRow)}
        </div>
      ) : null}
      {other.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Izin Lainnya</p>
          {other.map(renderRow)}
        </div>
      ) : null}
    </div>
  );
}

/** User management: CRUD + permission overrides (ALLOW/DENY) per user. */
export default function UsersPage() {
  const [rows, setRows] = useState<AuthUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AuthUser | null>(null);
  const [form, setForm] = useState({ username: "", password: "", full_name: "", role_id: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AuthUser | null>(null);

  const [overrideTarget, setOverrideTarget] = useState<AuthUser | null>(null);
  const [overrides, setOverrides] = useState<Record<string, "ALLOW" | "DENY" | "">>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [users, roleList, permissionList] = await Promise.all([
        listUsers({ page, pageSize: PAGE_SIZE, search: search || undefined }),
        listRoles({ pageSize: 100 }),
        listPermissions(),
      ]);
      setRows(users.data);
      setPagination(users.pagination);
      setRoles(roleList.data);
      setPermissions(permissionList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pengguna.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [load, reloadToken]);

  function openCreate() {
    setEditing(null);
    setForm({ username: "", password: "", full_name: "", role_id: String(roles[0]?.id ?? "") });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(user: AuthUser) {
    setEditing(user);
    setForm({ username: user.username, password: "", full_name: user.full_name, role_id: String(user.role_id) });
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit() {
    const roleId = Number(form.role_id);
    if (!form.full_name.trim()) return setFormError("Nama lengkap wajib diisi.");
    if (!roleId) return setFormError("Role wajib dipilih.");
    if (!editing) {
      if (!form.username.trim()) return setFormError("Username wajib diisi.");
      if (form.password.length < 8) return setFormError("Password minimal 8 karakter.");
    } else if (form.password && form.password.length < 8) {
      return setFormError("Password minimal 8 karakter.");
    }

    setSaving(true);
    try {
      if (editing) {
        await updateUser(editing.id, {
          username: form.username !== editing.username ? form.username : undefined,
          full_name: form.full_name,
          role_id: roleId,
          ...(form.password ? { password: form.password } : {}),
        });
      } else {
        await createUser({ username: form.username, password: form.password, full_name: form.full_name, role_id: roleId });
      }
      setFormOpen(false);
      setReloadToken((t) => t + 1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan pengguna.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteUser(deleteTarget.id);
      setReloadToken((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus pengguna.");
    } finally {
      setDeleteTarget(null);
    }
  }

  async function openOverrides(user: AuthUser) {
    setOverrideTarget(user);
    try {
      const result = await getPermissionOverrides(user.id);
      const map: Record<string, "ALLOW" | "DENY" | ""> = {};
      for (const p of permissions) map[p.code] = "";
      for (const o of result.overrides) map[o.code] = o.effect as "ALLOW" | "DENY";
      setOverrides(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat override.");
    }
  }

  async function saveOverrides() {
    if (!overrideTarget) return;
    const list = Object.entries(overrides)
      .filter(([, effect]) => effect === "ALLOW" || effect === "DENY")
      .map(([code, effect]) => ({ code, effect: effect as "ALLOW" | "DENY" }));
    setSaving(true);
    try {
      await setPermissionOverrides(overrideTarget.id, list);
      setOverrideTarget(null);
      setReloadToken((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan override.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <ModuleHeader
        icon={Users}
        title="User Management"
        description="Kelola pengguna, role, dan override izin (ALLOW/DENY) per akun."
        eyebrow="Pengaturan آ· Akses"
        actions={
          <button type="button" onClick={openCreate} className="btn btn-primary btn-primary-size">
            + Tambah User
          </button>
        }
      />

      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="control w-full sm:w-80">
            <Search size={14} className="shrink-0 text-slate-500" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari username / nama / role..."
              className="control-input"
            />
          </div>
          <span className="text-sm font-semibold tabular-nums text-slate-500">
            {pagination.total.toLocaleString("id-ID")} pengguna
          </span>
        </div>

        {error ? (
          <div role="alert" className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-190 border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                {["No", "ID", "Username", "Nama Lengkap", "Role", "Izin Efektif", "Aksi"].map((h) => (
                  <th key={h} className="table-header whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`skeleton-${i}`} className="border-b border-slate-100">
                    <td colSpan={7} className="px-4 py-3">
                      <div className="h-3.5 animate-pulse rounded-md bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-400">
                    Tidak ada pengguna.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr
                    key={row.id}
                    className="border-b border-slate-100 transition-colors duration-100 hover:bg-slate-50"
                  >
                    <td className="table-cell font-semibold tabular-nums text-slate-400">
                      {(page - 1) * PAGE_SIZE + index + 1}
                    </td>
                    <td className="table-cell tabular-nums text-slate-500">{row.id}</td>
                    <td className="table-cell">{row.username}</td>
                    <td className="table-cell whitespace-nowrap font-medium text-slate-800">{row.full_name}</td>
                    <td className="table-cell">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                        {row.role_name}
                      </span>
                    </td>
                    <td className="table-cell tabular-nums text-slate-500">{row.permissions.length} izin</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => openEdit(row)} className="btn btn-soft btn-compact">
                          <Pencil size={12} />
                          Edit
                        </button>
                        <button type="button" onClick={() => void openOverrides(row)} className="btn btn-soft btn-compact">
                          <KeyRound size={12} />
                          Izin
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(row)} className="btn btn-danger btn-compact">
                          <Trash2 size={12} />
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
          <p className="tabular-nums text-slate-600">
            {pagination.total} pengguna آ· halaman {pagination.page} dari {pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn btn-secondary btn-default"
            >
              <ChevronLeft size={14} />
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn btn-secondary btn-default"
            >
              Berikutnya
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={formOpen}
        title={editing ? "Edit User" : "Tambah User"}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="btn btn-secondary btn-default">Batal</button>
            <button type="button" onClick={handleSubmit} disabled={saving} className="btn btn-primary btn-primary-size">Simpan</button>
          </>
        }
      >
        {formError ? <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div> : null}
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Username *</label>
            <input value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Nama Lengkap *</label>
            <input value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">{editing ? "Password Baru (opsional)" : "Password *"}</label>
            <input type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Role *</label>
            <select value={form.role_id} onChange={(e) => setForm((f) => ({ ...f, role_id: e.target.value }))} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
              <option value="">â€” Pilih role”</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(overrideTarget)}
        title={`Override Izin” ${overrideTarget?.username ?? ""}`}
        onClose={() => setOverrideTarget(null)}
        wide
        footer={
          <>
            <button type="button" onClick={() => setOverrideTarget(null)} className="btn btn-secondary btn-default">Batal</button>
            <button type="button" onClick={saveOverrides} disabled={saving} className="btn btn-primary btn-primary-size">Simpan</button>
          </>
        }
      >
        <p className="mb-3 text-xs text-zinc-500">
          ALLOW menambah izin di luar role; DENY mencabut izin dari role. Kosong = warisan role.
          Rule area produksi (mis. <span className="font-mono">production:ring-1:access</span>) menentukan
          halaman dashboard yang bisa dibuka.
        </p>
        <PermissionOverrideGroups
          overrides={overrides}
          setOverrides={setOverrides}
          descriptions={Object.fromEntries(permissions.map((p) => [p.code, p.description ?? ""]))}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus User"
        message={`Hapus user ${deleteTarget?.username ?? ""}? Data produksi miliknya tetap tersimpan (operator menjadi kosong).`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
