"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, KeyRound, Pencil, Search, Trash2, X } from "lucide-react";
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
import { useUrlFilterSync } from "@/lib/client/hooks/use-url-filters";
import type { AuthUser, Pagination, Permission, Role } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { ConfirmDialog } from "@/components/dashboard/ui/Dialog";
import { ActiveFilterChips, type FilterChipItem } from "@/components/dashboard/filters/ActiveFilterChips";
import { FilterDrawer, MobileFilterTrigger } from "@/components/dashboard/filters/FilterDrawer";
import { SearchableSelectFilter } from "@/components/dashboard/filters/SearchableSelectFilter";
import { TableEmptyState } from "@/components/dashboard/filters/TableEmptyState";
import { TableSkeletonRows } from "@/components/dashboard/filters/TableSkeletonRows";
import { UserFormModal, UserOverridesModal, type UserFormState } from "./UserModals";

const PAGE_SIZE = 20;

export function UsersView() {
  const urlParams = useSearchParams();
  const initialSearch = urlParams.get("search") ?? "";
  const rawRoleId = urlParams.get("roleId");
  const initialRoleId = rawRoleId && /^\d+$/.test(rawRoleId) ? rawRoleId : "";
  const initialPage = Math.max(1, Number.parseInt(urlParams.get("page") ?? "1", 10) || 1);

  const [rows, setRows] = useState<AuthUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: initialPage,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [roleId, setRoleId] = useState(initialRoleId);
  const [page, setPage] = useState(initialPage);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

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
    roleId: roleId || undefined,
    page: page > 1 ? String(page) : undefined,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [roleList, permissionList] = await Promise.all([
          listRoles({ pageSize: 100 }),
          listPermissions(),
        ]);
        if (!cancelled) {
          setRoles(roleList.data);
          setPermissions(permissionList);
        }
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
      const users = await listUsers({
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        roleId: roleId ? Number(roleId) : undefined,
      });
      setRows(users.data);
      setPagination(users.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pengguna.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, roleId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadToken]);

  const roleOptions = useMemo(
    () => roles.map((r) => ({ label: r.name, value: String(r.id) })),
    [roles],
  );

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  function resetAllFilters() {
    setSearchInput("");
    setSearch("");
    setRoleId("");
    setPage(1);
  }

  const activeFilterCount = (search ? 1 : 0) + (roleId ? 1 : 0);

  const chips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = [];
    if (search) {
      items.push({ id: "search", label: "Cari", value: search, onRemove: clearSearch });
    }
    if (roleId) {
      const matched = roles.find((r) => String(r.id) === roleId);
      items.push({
        id: "role",
        label: "Role",
        value: matched?.name ?? `#${roleId}`,
        onRemove: () => {
          setRoleId("");
          setPage(1);
        },
      });
    }
    return items;
  }, [search, roleId, roles]);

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
    const parsedRoleId = Number(form.role_id);
    if (!form.full_name.trim()) return setFormError("Nama lengkap wajib diisi.");
    if (!parsedRoleId) return setFormError("Role wajib dipilih.");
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
          role_id: parsedRoleId,
          ...(form.password ? { password: form.password } : {}),
        });
      } else {
        await createUser({
          username: form.username,
          password: form.password,
          full_name: form.full_name,
          role_id: parsedRoleId,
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

      <div className="card-panel overflow-hidden" aria-busy={loading}>
        <div className="flex flex-wrap items-center gap-2.5 border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-3">
          <div className="control min-w-44 flex-1 sm:max-w-80">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari username, nama, atau role"
              aria-label="Cari username, nama, atau role"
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

          <div className="hidden lg:block">
            <SearchableSelectFilter
              label="Role"
              options={roleOptions}
              selected={roleId}
              onChange={(next) => {
                setRoleId(next);
                setPage(1);
              }}
              searchPlaceholder="Cari role..."
              allLabel="Semua role"
            />
          </div>

          <MobileFilterTrigger
            activeCount={roleId ? 1 : 0}
            onOpen={() => setDrawerOpen(true)}
          />
        </div>

        <ActiveFilterChips
          chips={chips}
          onResetAll={resetAllFilters}
          resultSummary={
            loading ? "Memuat..." : `${pagination.total.toLocaleString("id-ID")} pengguna`
          }
        />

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
                <TableSkeletonRows colSpan={6} />
              ) : rows.length === 0 ? (
                <TableEmptyState
                  colSpan={6}
                  hasActiveFilters={activeFilterCount > 0}
                  emptyTitle="Tidak ada pengguna."
                  onResetFilters={resetAllFilters}
                />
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
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
              className="btn btn-secondary btn-compact"
            >
              <ChevronLeft size={14} strokeWidth={1.5} />
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="btn btn-secondary btn-compact"
            >
              Berikutnya
              <ChevronRight size={14} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      <FilterDrawer
        open={drawerOpen}
        title="Filter pengguna"
        activeCount={activeFilterCount}
        onClose={() => setDrawerOpen(false)}
        onReset={resetAllFilters}
      >
        <div className="field">
          <span className="field-label">Role</span>
          <SearchableSelectFilter
            label="Role"
            options={roleOptions}
            selected={roleId}
            onChange={(next) => {
              setRoleId(next);
              setPage(1);
            }}
            searchPlaceholder="Cari role..."
            allLabel="Semua role"
            fullWidth
          />
        </div>
      </FilterDrawer>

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
