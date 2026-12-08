"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, KeyRound, Pencil, Search, Trash2 } from "lucide-react";
import {
  createUser,
  deleteUser,
  getPermissionOverrides,
  listPermissions,
  listRoles,
  listUsers,
  setPermissionOverrides,
  updateUser,
} from "@/lib/client/api/auth";
import type { AuthUser, Pagination, Permission, Role } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { ConfirmDialog } from "@/components/dashboard/ui/Dialog";
import { UserFormModal, UserOverridesModal, type UserFormState } from "./UserModals";

const PAGE_SIZE = 20;

export function UsersView() {
  const [rows, setRows] = useState<AuthUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AuthUser | null>(null);
  const [form, setForm] = useState<UserFormState>({
    username: "",
    password: "",
    full_name: "",
    role_id: "",
  });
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
    setForm({
      username: user.username,
      password: "",
      full_name: user.full_name,
      role_id: String(user.role_id),
    });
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
        await createUser({
          username: form.username,
          password: form.password,
          full_name: form.full_name,
          role_id: roleId,
        });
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
      for (const permission of permissions) map[permission.code] = "";
      for (const override of result.overrides) map[override.code] = override.effect as "ALLOW" | "DENY";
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
    <div className="animate-rise flex flex-col gap-6">
      <ModuleHeader
        title="Pengguna"
        description="Kelola akun pengguna, role, dan override izin per akun"
        actions={
          <button type="button" onClick={openCreate} className="btn btn-primary btn-default">
            + Tambah pengguna
          </button>
        }
      />

      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-3">
          <div className="control w-full sm:w-80">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari username, nama, atau role"
              className="control-input"
            />
          </div>
          <span className="font-mono text-xs tabular-nums text-neutral-500">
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
              <tr className="border-b border-neutral-200/80 bg-neutral-50">
                {["No", "Username", "Nama lengkap", "Role", "Izin efektif", "Aksi"].map((header) => (
                  <th key={header} className="table-header whitespace-nowrap">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={`skeleton-${index}`} className="border-b border-neutral-100">
                    <td colSpan={6} className="px-4 py-3">
                      <div className="h-3.5 rounded bg-neutral-100" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-neutral-400">
                    Tidak ada pengguna
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr
                    key={row.id}
                    className="border-b border-neutral-100 transition-colors duration-100 hover:bg-neutral-50"
                  >
                    <td className="table-cell font-mono text-xs tabular-nums text-neutral-400">
                      {(page - 1) * PAGE_SIZE + index + 1}
                    </td>
                    <td className="table-cell font-mono text-xs text-neutral-800">{row.username}</td>
                    <td className="table-cell whitespace-nowrap font-medium text-neutral-900">{row.full_name}</td>
                    <td className="table-cell">
                      <span className="stamp-tag">{row.role_name}</span>
                    </td>
                    <td className="table-cell font-mono text-xs tabular-nums text-neutral-500">
                      {row.permissions.length} izin
                    </td>
                    <td className="table-cell">
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => openEdit(row)} className="btn btn-soft btn-compact">
                          <Pencil size={13} strokeWidth={1.5} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void openOverrides(row)}
                          className="btn btn-soft btn-compact"
                        >
                          <KeyRound size={13} strokeWidth={1.5} />
                          Izin
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          className="btn btn-danger btn-compact"
                        >
                          <Trash2 size={13} strokeWidth={1.5} />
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

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-neutral-200/80 bg-neutral-50/70 px-4 py-3 text-xs">
          <p className="font-mono tabular-nums text-neutral-500">
            {pagination.total.toLocaleString("id-ID")} pengguna · halaman {pagination.page} / {pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn btn-secondary btn-compact"
            >
              <ChevronLeft size={14} strokeWidth={1.5} />
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn btn-secondary btn-compact"
            >
              Berikutnya
              <ChevronRight size={14} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      <UserFormModal
        open={formOpen}
        editing={editing}
        form={form}
        roles={roles}
        formError={formError}
        saving={saving}
        onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        onClose={() => setFormOpen(false)}
        onSubmit={() => void handleSubmit()}
      />

      <UserOverridesModal
        target={overrideTarget}
        overrides={overrides}
        permissions={permissions}
        saving={saving}
        onSetOverrides={setOverrides}
        onClose={() => setOverrideTarget(null)}
        onSave={() => void saveOverrides()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus User"
        message={`Hapus user ${deleteTarget?.username ?? ""}? Data produksi miliknya tetap tersimpan (operator menjadi kosong).`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
