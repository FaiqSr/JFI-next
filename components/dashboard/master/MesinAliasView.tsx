"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import {
  createMesinAlias,
  deleteMesinAlias,
  getNamaMc,
  listMesinAlias,
  updateMesinAlias,
} from "@/lib/client/api";
import { AREA_LABELS, allowedAreas, LHP_AREAS } from "@/lib/client/config/areas";
import type { LhpArea, MesinAliasRow, Pagination } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import {
  MesinAliasDeleteModal,
  MesinAliasFormModal,
  type MesinAliasFormState,
} from "./MesinAliasModals";

const PAGE_SIZE = 25;

export function MesinAliasView({ embedded = false }: { embedded?: boolean }) {
  const { user } = useSession();
  const allowedLhpAreas = useMemo<LhpArea[]>(() => {
    const rules = allowedAreas(user).filter((code): code is LhpArea =>
      (LHP_AREAS as readonly string[]).includes(code),
    );
    return rules.length > 0 ? rules : [...LHP_AREAS];
  }, [user]);
  const canManage = hasPermission(user, PERM.LHP_MASTER_MANAGE);

  const [area, setArea] = useState<LhpArea>(allowedLhpAreas[0]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<MesinAliasRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [namaMcOptions, setNamaMcOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [form, setForm] = useState<MesinAliasFormState>({ jobdesc: "", namaMc: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingRow, setDeletingRow] = useState<MesinAliasRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, names] = await Promise.all([
        listMesinAlias({ area, search: search || undefined, page, pageSize: PAGE_SIZE }),
        getNamaMc(area),
      ]);
      setRows(list.data);
      setPagination(list.pagination);
      setNamaMcOptions(names);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat master mesin alias");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [area, search, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [load, reloadToken]);

  function openCreate() {
    setEditingKey(null);
    setForm({ jobdesc: "", namaMc: "" });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(row: MesinAliasRow) {
    setEditingKey(row.jobdescNorm);
    setForm({ jobdesc: row.jobdescNorm, namaMc: row.namaMc });
    setFormError(null);
    setFormOpen(true);
  }

  async function handleDelete() {
    if (!deletingRow) return;
    setDeleting(true);
    const result = await deleteMesinAlias({
      area: deletingRow.area,
      jobdescNorm: deletingRow.jobdescNorm,
    });
    setDeleting(false);
    if (result.ok) {
      setDeletingRow(null);
      setReloadToken((t) => t + 1);
    } else {
      setDeleteError(result.details ? `${result.error}: ${result.details}` : result.error);
    }
  }

  async function handleSubmit() {
    if (!form.jobdesc.trim()) return setFormError("Job Description wajib diisi");
    setSaving(true);
    const result = editingKey
      ? await updateMesinAlias(
          { area, jobdescNorm: editingKey },
          { area, jobdescNorm: form.jobdesc, namaMc: form.namaMc },
        )
      : await createMesinAlias({
          area,
          jobdesc: form.jobdesc,
          namaMc: form.namaMc,
        });
    setSaving(false);
    if (result.ok) {
      setFormOpen(false);
      setReloadToken((t) => t + 1);
    } else {
      setFormError(result.details ? `${result.error}: ${result.details}` : result.error);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {!embedded ? (
        <ModuleHeader
          title="Tabel Job Desc"
          description="Master Job Description (nama mesin) per area produksi"
          actions={
            canManage ? (
              <button type="button" onClick={openCreate} className="btn btn-primary btn-default">
                <Plus size={15} strokeWidth={1.5} />
                Tambah job desc
              </button>
            ) : null
          }
        />
      ) : null}

      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="card-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Area"
              value={area}
              onChange={(e) => {
                setArea(e.target.value as LhpArea);
                setPage(1);
              }}
              disabled={allowedLhpAreas.length === 1}
              className="field-input w-40"
            >
              {allowedLhpAreas.map((item) => (
                <option key={item} value={item}>
                  {AREA_LABELS[item]}
                </option>
              ))}
            </select>
            <div className="control w-full sm:w-72">
              <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari job desc atau mesin"
                className="control-input"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs tabular-nums text-neutral-500">
              {pagination.total.toLocaleString("id-ID")} baris
            </span>
            {embedded && canManage ? (
              <button type="button" onClick={openCreate} className="btn btn-primary btn-default">
                <Plus size={15} strokeWidth={1.5} />
                Tambah job desc
              </button>
            ) : null}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-190 border-collapse text-left text-sm">
            <thead className="border-b border-neutral-200/80 bg-neutral-50">
              <tr>
                {["Job description", "Nama MC", "Diperbarui", ...(canManage ? ["Aksi"] : [])].map((header) => (
                  <th key={header} className="table-header whitespace-nowrap">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canManage ? 4 : 3} className="px-4 py-12 text-center text-sm text-neutral-400">
                    Memuat...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 4 : 3} className="px-4 py-12 text-center text-sm text-neutral-400">
                    Tidak ada data
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={`${row.area}|${row.jobdescNorm}`}
                    className="border-b border-neutral-100 transition-colors duration-100 hover:bg-neutral-50"
                  >
                    <td className="table-cell font-mono text-xs text-neutral-800">{row.jobdescNorm}</td>
                    <td className="table-cell font-medium text-neutral-900">
                      {row.namaMc || <span className="font-normal text-amber-600">(draft)</span>}
                    </td>
                    <td className="table-cell font-mono text-xs tabular-nums text-neutral-500">
                      {new Date(row.updatedAt).toLocaleString("id-ID")}
                    </td>
                    {canManage ? (
                      <td className="table-cell">
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => openEdit(row)} className="btn btn-soft btn-compact">
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingRow(row);
                              setDeleteError(null);
                            }}
                            className="btn btn-danger btn-compact"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-neutral-200/80 bg-neutral-50/70 px-4 py-3 text-xs text-neutral-500">
          <span className="font-mono tabular-nums">
            {pagination.total.toLocaleString("id-ID")} baris · halaman {pagination.page} / {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn btn-secondary btn-compact"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn btn-secondary btn-compact"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      <MesinAliasFormModal
        open={formOpen}
        isEditing={Boolean(editingKey)}
        form={form}
        namaMcOptions={namaMcOptions}
        formError={formError}
        saving={saving}
        onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        onClose={() => setFormOpen(false)}
        onSubmit={() => void handleSubmit()}
      />

      <MesinAliasDeleteModal
        row={deletingRow}
        deleting={deleting}
        deleteError={deleteError}
        onClose={() => setDeletingRow(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
