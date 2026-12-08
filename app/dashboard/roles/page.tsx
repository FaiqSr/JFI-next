"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createRole,
  deleteRole,
  listPermissions,
  listRoles,
  setRolePermissions,
  updateRole,
} from "@/lib/client/api/auth";
import type { Pagination, Permission, Role } from "@/lib/client/types";
import { Search, KeyRound } from "lucide-react";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { Modal, ConfirmDialog } from "@/components/dashboard/ui/Dialog";

const PAGE_SIZE = 20;
const ADMIN_ROLE = "ADMIN";

/** Role & permission management. ADMIN role is protected from rename/delete. */
export default function RolesPage() {
  const [rows, setRows] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [form, setForm] = useState({ name: "", description: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);

  const [permTarget, setPermTarget] = useState<Role | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [roles, permissionList] = await Promise.all([
        listRoles({ page, pageSize: PAGE_SIZE, search: search || undefined }),
        listPermissions(),
      ]);
      setRows(roles.data);
      setPagination(roles.pagination);
      setPermissions(permissionList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat role.");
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
    setForm({ name: "", description: "" });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(role: Role) {
    setEditing(role);
    setForm({ name: role.name, description: role.description ?? "" });
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit() {
    if (!form.name.trim()) return setFormError("Nama role wajib diisi.");
    setSaving(true);
    try {
      if (editing) {
        await updateRole(editing.id, {
          name: form.name !== editing.name ? form.name : undefined,
          description: form.description || null,
        });
      } else {
        await createRole({ name: form.name, description: form.description || undefined });
      }
      setFormOpen(false);
      setReloadToken((t) => t + 1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan role.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteRole(deleteTarget.id);
      setReloadToken((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus role.");
    } finally {
      setDeleteTarget(null);
    }
  }

  function openPermissions(role: Role) {
    setPermTarget(role);
    setSelected(new Set(role.permissions));
  }

  async function savePermissions() {
    if (!permTarget) return;
    setSaving(true);
    try {
      await setRolePermissions(permTarget.id, [...selected]);
      setPermTarget(null);
      setReloadToken((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan izin role.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="min-w-0">
        <p className="eyebrow">Pengaturan · Akses</p>
        <div className="mt-2">
          <ModuleHeader
            icon={KeyRound}
            title="Role & Hak Akses"
            description="Kelola role dan matriks izin (permission) yang melekat padanya."
            actions={
              <button type="button" onClick={openCreate} className="btn btn-primary btn-primary-size">
                + Tambah Role
              </button>
            }
          />
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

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
              placeholder="Cari role..."
              className="control-input"
            />
          </div>
          <span className="text-sm font-semibold tabular-nums text-slate-500">
            {pagination.total.toLocaleString("id-ID")} role
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-190 border-collapse text-left text-sm">
          <thead className="border-b border-zinc-200 bg-slate-50">
            <tr>
              {["ID", "Nama Role", "Deskripsi", "Izin", "Aksi"].map((h) => (
                <th key={h} className="table-header whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">Memuat...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">Tidak ada role.</td></tr>
            ) : (
              rows.map((role) => {
                const isAdmin = role.name === ADMIN_ROLE;
                return (
                  <tr key={role.id} className="border-b border-slate-100 transition-colors duration-100 hover:bg-slate-50">
                    <td className="table-cell tabular-nums text-slate-400">{role.id}</td>
                    <td className="table-cell whitespace-nowrap font-bold text-slate-900">
                      {role.name}
                      {isAdmin ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">terproteksi</span> : null}
                    </td>
                    <td className="table-cell">{role.description ?? "-"}</td>
                    <td className="table-cell tabular-nums text-slate-500">{role.permissions.length} izin</td>
                    <td className="table-cell">
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => openEdit(role)} disabled={isAdmin} className="btn btn-soft btn-compact">Edit</button>
                        <button type="button" onClick={() => openPermissions(role)} className="btn btn-soft btn-compact">Izin</button>
                        <button type="button" onClick={() => setDeleteTarget(role)} disabled={isAdmin} className="btn btn-danger btn-compact">Hapus</button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
        <span>{pagination.total} role آ· halaman {pagination.page} dari {pagination.totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn btn-secondary btn-default">Sebelumnya</button>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="btn btn-secondary btn-default">Berikutnya</button>
        </div>
      </div>
      </div>

      <Modal
        open={formOpen}
        title={editing ? "Edit Role" : "Tambah Role"}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="btn btn-secondary btn-default">Batal</button>
            <button type="button" onClick={handleSubmit} disabled={saving} className="btn btn-primary btn-primary-size">{saving ? "Menyimpan..." : "Simpan"}</button>
          </>
        }
      >
        {formError ? <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div> : null}
        <div className="space-y-3">
          <div>
            <label className="field-label mb-1 block">Nama Role *</label>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} disabled={editing?.name === ADMIN_ROLE} className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm uppercase outline-none focus:border-zinc-900 disabled:bg-zinc-100" />
            <p className="mt-1 text-[11px] text-zinc-400">Disimpan UPPERCASE; hanya huruf, angka, dan underscore.</p>
          </div>
          <div>
            <label className="field-label mb-1 block">Deskripsi</label>
            <input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="field-input" />
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(permTarget)}
        title={`Izin Role” ${permTarget?.name ?? ""}`}
        onClose={() => setPermTarget(null)}
        wide
        footer={
          <>
            <button type="button" onClick={() => setPermTarget(null)} className="btn btn-secondary btn-default">Batal</button>
            <button type="button" onClick={savePermissions} disabled={saving} className="btn btn-primary btn-primary-size">{saving ? "Menyimpan..." : "Simpan"}</button>
          </>
        }
      >
        <div className="space-y-2">
          {permissions.map((permission) => (
            <label key={permission.code} className="flex items-start gap-3 rounded-lg border border-zinc-200 px-3 py-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={selected.has(permission.code)}
                onChange={(e) => {
                  setSelected((prev) => {
                    const next = new Set(prev);
                    if (e.target.checked) next.add(permission.code);
                    else next.delete(permission.code);
                    return next;
                  });
                }}
              />
              <span className="min-w-0">
                <span className="block font-mono text-xs text-zinc-800">{permission.code}</span>
                <span className="block text-[11px] text-zinc-500">{permission.description}</span>
              </span>
            </label>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Role"
        message={`Hapus role ${deleteTarget?.name ?? ""}? Role yang masih dipakai user akan ditolak.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
