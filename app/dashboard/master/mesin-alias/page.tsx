"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { createMesinAlias, deleteMesinAlias, getNamaMc, listMesinAlias, updateMesinAlias } from "@/lib/client/api";
import { AREA_LABELS, allowedAreas, LHP_AREAS } from "@/lib/client/config/areas";
import type { LhpArea, MesinAliasRow, Pagination } from "@/lib/client/types";
import { Search, Cog } from "lucide-react";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { Modal } from "@/components/dashboard/ui/Dialog";

const PAGE_SIZE = 25;

/** Master mesin alias (Tabel Job Desc) CRUD. */
export default function MasterMesinAliasPage() {
  const { user } = useSession();
  const allowedAreasMemo = useMemo<LhpArea[]>(() => {
    const rules = allowedAreas(user).filter((code): code is LhpArea =>
      (LHP_AREAS as readonly string[]).includes(code),
    );
    return rules.length > 0 ? rules : [...LHP_AREAS];
  }, [user]);
  const canManage = hasPermission(user, PERM.LHP_MASTER_MANAGE);

  const [area, setArea] = useState<LhpArea>(allowedAreasMemo[0]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<MesinAliasRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 1 });
  const [namaMcOptions, setNamaMcOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [form, setForm] = useState({ jobdesc: "", namaMc: "" });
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
      setError(err instanceof Error ? err.message : "Gagal memuat master mesin alias.");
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

  function openDelete(row: MesinAliasRow) {
    setDeletingRow(row);
    setDeleteError(null);
  }

  async function handleDelete() {
    if (!deletingRow) return;
    setDeleting(true);
    const result = await deleteMesinAlias({ area: deletingRow.area, jobdescNorm: deletingRow.jobdescNorm });
    setDeleting(false);
    if (result.ok) {
      setDeletingRow(null);
      setReloadToken((t) => t + 1);
    } else {
      setDeleteError(result.details ? `${result.error}: ${result.details}` : result.error);
    }
  }

  async function handleSubmit() {
    if (!form.jobdesc.trim()) return setFormError("Job Description wajib diisi.");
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
      <div className="min-w-0">
        <p className="eyebrow">Master Data · LHP</p>
        <div className="mt-2">
          <ModuleHeader
            icon={Cog}
            title="Tabel Job Desc"
            description="Master Job Description (nama mesin) per area produksi."
            actions={
              canManage ? (
                <button type="button" onClick={openCreate} className="btn btn-primary btn-primary-size">
                  + Tambah Job Desc
                </button>
              ) : null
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
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="field">
              <span className="field-label">Area</span>
              <select
                value={area}
                onChange={(e) => {
                  setArea(e.target.value as LhpArea);
                  setPage(1);
                }}
                disabled={allowedAreasMemo.length === 1}
                className="field-input cursor-pointer disabled:cursor-not-allowed"
              >
                {allowedAreasMemo.map((a) => (
                  <option key={a} value={a}>
                    {AREA_LABELS[a]}
                  </option>
                ))}
              </select>
            </label>
            <div className="control h-9 w-full min-w-45 self-end flex-1 sm:w-80 sm:flex-none">
              <Search size={14} className="shrink-0 text-slate-500" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari job desc / mesin..."
                className="control-input"
              />
            </div>
          </div>
          <span className="text-sm font-semibold tabular-nums text-slate-500">
            {pagination.total.toLocaleString("id-ID")} baris
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-190 border-collapse text-left text-sm">
          <thead className="border-b border-zinc-200 bg-slate-50">
            <tr>
              {["Job Description", "Nama MC", "Diperbarui", ...(canManage ? ["Aksi"] : [])].map((h) => (
                <th key={h} className="table-header whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={canManage ? 4 : 3} className="px-4 py-12 text-center text-sm text-slate-400">Memuat...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={canManage ? 4 : 3} className="px-4 py-12 text-center text-sm text-slate-400">Tidak ada data.</td></tr>
            ) : (
              rows.map((row) => (
                <tr key={`${row.area}|${row.jobdescNorm}`} className="border-b border-slate-100 transition-colors duration-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono text-zinc-800">{row.jobdescNorm}</td>
                  <td className="table-cell">{row.namaMc || <span className="text-amber-600">(draft)</span>}</td>
                  <td className="table-cell tabular-nums text-slate-500">{new Date(row.updatedAt).toLocaleString("id-ID")}</td>
                  {canManage ? (
                    <td className="table-cell">
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => openEdit(row)} className="btn btn-soft btn-compact">Edit</button>
                        <button type="button" onClick={() => openDelete(row)} className="btn btn-soft btn-compact text-red-600">Hapus</button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
        <span>{pagination.total} baris آ· halaman {pagination.page} dari {pagination.totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn btn-secondary btn-default">Sebelumnya</button>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="btn btn-secondary btn-default">Berikutnya</button>
        </div>
      </div>
      </div>

      <Modal
        open={formOpen}
        title={editingKey ? "Edit Job Desc" : "Tambah Job Desc"}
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
            <label className="field-label mb-1 block">Job Description *</label>
            <input value={form.jobdesc} onChange={(e) => setForm((f) => ({ ...f, jobdesc: e.target.value }))} className="field-input" />
          </div>
          <div>
            <label className="field-label mb-1 block">Nama MC</label>
            <select
              value={form.namaMc}
              onChange={(e) => setForm((f) => ({ ...f, namaMc: e.target.value }))}
              className="field-input"
            >
              <option value="">— Draft (tanpa mesin) —</option>
              {namaMcOptions.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-zinc-400">Kosongkan untuk menyimpan sebagai draft.</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={deletingRow !== null}
        title="Hapus Job Desc"
        onClose={() => setDeletingRow(null)}
        footer={
          <>
            <button type="button" onClick={() => setDeletingRow(null)} className="btn btn-secondary btn-default">Batal</button>
            <button type="button" onClick={handleDelete} disabled={deleting} className="btn btn-primary btn-primary-size">{deleting ? "Menghapus..." : "Hapus"}</button>
          </>
        }
      >
        {deleteError ? <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</div> : null}
        <p className="text-sm text-zinc-600">
          Yakin ingin menghapus job desc <span className="font-mono font-semibold text-zinc-800">{deletingRow?.jobdescNorm}</span>?
          Tindakan ini tidak dapat dibatalkan.
        </p>
      </Modal>
    </div>
  );
}
