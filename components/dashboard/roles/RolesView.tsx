"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import {
  createRole,
  deleteRole,
  listPermissions,
  listRoles,
  setRolePermissions,
  updateRole,
} from "@/lib/client/api/auth";
import { useUrlFilterSync } from "@/lib/client/hooks/use-url-filters";
import type { Pagination, Permission, Role } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { ConfirmDialog } from "@/components/dashboard/ui/Dialog";
import { ActiveFilterChips, type FilterChipItem } from "@/components/dashboard/filters/ActiveFilterChips";
import { TableEmptyState } from "@/components/dashboard/filters/TableEmptyState";
import { TableSkeletonRows } from "@/components/dashboard/filters/TableSkeletonRows";
import { RoleFormModal, RolePermissionsModal, type RoleFormState } from "./RoleModals";

const PAGE_SIZE = 20;
const ADMIN_ROLE = "ADMIN";

export function RolesView() {
  const urlParams = useSearchParams();
  const initialSearch = urlParams.get("search") ?? "";
  const initialPage = Math.max(1, Number.parseInt(urlParams.get("page") ?? "1", 10) || 1);

  const [rows, setRows] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: initialPage,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [page, setPage] = useState(initialPage);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [form, setForm] = useState<RoleFormState>({ name: "", description: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);

  const [permTarget, setPermTarget] = useState<Role | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (searchInput === search) return;
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useUrlFilterSync({
    search: search || undefined,
    page: page > 1 ? String(page) : undefined,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const permissionList = await listPermissions();
        if (!cancelled) setPermissions(permissionList);
      } catch {
        // Handled by main loader if auth fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const roles = await listRoles({ page, pageSize: PAGE_SIZE, search: search || undefined });
      setRows(roles.data);
      setPagination(roles.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat role.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadToken]);

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  const chips = useMemo<FilterChipItem[]>(() => {
    if (!search) return [];
    return [{ id: "search", label: "Cari", value: search, onRemove: clearSearch }];
  }, [search]);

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
    <div className="animate-rise flex flex-col gap-6">
      <ModuleHeader
        title="Role & hak akses"
        description="Kelola role dan matriks izin yang melekat pada tiap role"
        actions={
          <button type="button" onClick={openCreate} className="btn btn-primary btn-default">
            + Tambah role
          </button>
        }
      />

      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="card-panel overflow-hidden" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-3">
          <div className="control w-full sm:w-80">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama atau deskripsi role"
              aria-label="Cari nama atau deskripsi role"
              className="control-input"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Bersihkan pencarian"
                className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
              >
                <X size={13} strokeWidth={1.75} />
              </button>
            ) : null}
          </div>
        </div>

        <ActiveFilterChips
          chips={chips}
          onResetAll={clearSearch}
          resultSummary={
            loading ? "Memuat..." : `${pagination.total.toLocaleString("id-ID")} role`
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-190 border-collapse text-left text-sm">
            <thead className="border-b border-neutral-200/80 bg-neutral-50">
              <tr>
                {["ID", "Nama role", "Deskripsi", "Izin", "Aksi"].map((header) => (
                  <th key={header} className="table-header whitespace-nowrap">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows colSpan={5} />
              ) : rows.length === 0 ? (
                <TableEmptyState
                  colSpan={5}
                  hasActiveFilters={Boolean(search)}
                  emptyTitle="Tidak ada role."
                  onResetFilters={clearSearch}
                />
              ) : (
                rows.map((role) => {
                  const isAdmin = role.name === ADMIN_ROLE;
                  return (
                    <tr
                      key={role.id}
                      className="border-b border-neutral-100 transition-colors duration-100 hover:bg-neutral-50"
                    >
                      <td className="table-cell font-mono text-xs tabular-nums text-neutral-400">{role.id}</td>
                      <td className="table-cell whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="stamp-tag">{role.name}</span>
                          {isAdmin ? (
                            <span className="text-xs text-neutral-400">terproteksi</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="table-cell">{role.description ?? "-"}</td>
                      <td className="table-cell font-mono text-xs tabular-nums text-neutral-500">
                        {role.permissions.length} izin
                      </td>
                      <td className="table-cell">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(role)}
                            disabled={isAdmin}
                            className="btn btn-soft btn-compact"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openPermissions(role)}
                            className="btn btn-soft btn-compact"
                          >
                            Izin
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(role)}
                            disabled={isAdmin}
                            className="btn btn-danger btn-compact"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-neutral-200/80 bg-neutral-50/70 px-4 py-3 text-xs text-neutral-500">
          <span className="font-mono tabular-nums">
            {pagination.total.toLocaleString("id-ID")} role · halaman {pagination.page} / {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
              className="btn btn-secondary btn-compact"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="btn btn-secondary btn-compact"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      <RoleFormModal
        open={formOpen}
        editing={editing}
        form={form}
        formError={formError}
        saving={saving}
        onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        onClose={() => setFormOpen(false)}
        onSubmit={() => void handleSubmit()}
      />

      <RolePermissionsModal
        target={permTarget}
        permissions={permissions}
        selected={selected}
        saving={saving}
        onToggle={(code, checked) => {
          setSelected((prev) => {
            const next = new Set(prev);
            if (checked) next.add(code);
            else next.delete(code);
            return next;
          });
        }}
        onClose={() => setPermTarget(null)}
        onSave={() => void savePermissions()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Role"
        message={`Hapus role ${deleteTarget?.name ?? ""}? Role yang masih dipakai user akan ditolak.`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
