"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { createKode, deleteKode, listKode, updateKode } from "@/lib/client/api";
import { AREA_LABELS, allowedAreas, LHP_AREAS } from "@/lib/client/config/areas";
import type { KodeLhpRow, LhpArea, Pagination } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { ConfirmDialog } from "@/components/dashboard/ui/Dialog";
import { EMPTY_KODE_FORM, KodeFormModal, type KodeFormState } from "./KodeFormModal";

const PAGE_SIZE = 25;

function getColumns(canManage: boolean): string[] {
  return ["Kode", "Nama MC", "Size", "Proses produksi", "ST", ...(canManage ? ["Aksi"] : [])];
}

export function KodeLhpView({ embedded = false }: { embedded?: boolean }) {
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
  const [rows, setRows] = useState<KodeLhpRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<{
    area: LhpArea;
    kode: string;
    sizeNorm: string;
    proses: string;
  } | null>(null);
  const [form, setForm] = useState<KodeFormState>({ ...EMPTY_KODE_FORM });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<KodeLhpRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listKode({
        area,
        search: search || undefined,
        page,
        pageSize: PAGE_SIZE,
      });
      setRows(result.data);
      setPagination(result.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat master KODE");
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
    setForm({ ...EMPTY_KODE_FORM });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(row: KodeLhpRow) {
    setEditingKey({ area: row.area, kode: row.kode, sizeNorm: row.sizeNorm, proses: row.proses });
    setForm({
      kode: row.kode,
      sizeNorm: row.sizeNorm,
      proses: row.proses,
      namaMc: row.namaMc,
      size: row.size,
      className: row.className ?? "",
      st: row.st === null ? "" : String(row.st),
    });
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit() {
    if (!form.kode.trim()) return setFormError("KODE wajib diisi");
    if (!form.namaMc.trim()) return setFormError("Nama MC wajib diisi");
    const st = form.st === "" ? null : Number(form.st);
    if (st !== null && !Number.isFinite(st)) return setFormError("ST harus berupa angka");

    const data = {
      area,
      kode: form.kode.trim(),
      sizeNorm: form.sizeNorm,
      proses: form.proses,
      namaMc: form.namaMc.trim(),
      size: form.size,
      className: form.className || null,
      st,
    };

    setSaving(true);
    const result = editingKey ? await updateKode(editingKey, data) : await createKode(data);
    setSaving(false);
    if (result.ok) {
      setFormOpen(false);
      setReloadToken((t) => t + 1);
    } else {
      setFormError(result.details ? `${result.error}: ${result.details}` : result.error);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const result = await deleteKode({
      area: deleteTarget.area,
      kode: deleteTarget.kode,
      sizeNorm: deleteTarget.sizeNorm,
      proses: deleteTarget.proses,
    });
    setDeleteTarget(null);
    if (result.ok) setReloadToken((t) => t + 1);
    else setError(result.error);
  }

  const columns = getColumns(canManage);

  return (
    <div className="flex flex-col gap-5">
      {!embedded ? (
        <ModuleHeader
          title="Tabel Effisien"
          description="Master KODE LHP: padanan size, proses, dan mesin untuk perhitungan efisiensi"
          actions={
            canManage ? (
              <button type="button" onClick={openCreate} className="btn btn-primary btn-default">
                <Plus size={15} strokeWidth={1.5} />
                Tambah kode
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
                placeholder="Cari kode, size, atau mesin"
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
                Tambah kode
              </button>
            ) : null}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-160 border-collapse text-left text-sm">
            <thead className="border-b border-neutral-200/80 bg-neutral-50">
              <tr>
                {columns.map((header) => (
                  <th
                    key={header}
                    className={`table-header whitespace-nowrap ${header === "ST" ? "text-right" : ""}`}
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-sm text-neutral-400">
                    Memuat...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-12 text-center text-sm text-neutral-400">
                    Tidak ada data
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={`${row.area}|${row.kode}|${row.sizeNorm}|${row.proses}`}
                    className="border-b border-neutral-100 transition-colors duration-100 hover:bg-neutral-50"
                  >
                    <td className="table-cell">
                      <span className="stamp-tag">{row.kode}</span>
                    </td>
                    <td className="table-cell font-medium text-neutral-900">{row.namaMc}</td>
                    <td className="table-cell">{row.size}</td>
                    <td className="table-cell">{row.proses || "-"}</td>
                    <td className="table-cell text-right font-mono tabular-nums">
                      {row.st == null ? "-" : row.st.toFixed(3)}
                    </td>
                    {canManage ? (
                      <td className="table-cell">
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => openEdit(row)} className="btn btn-soft btn-compact">
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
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

      <KodeFormModal
        open={formOpen}
        isEditing={Boolean(editingKey)}
        area={area}
        form={form}
        formError={formError}
        saving={saving}
        onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        onClose={() => setFormOpen(false)}
        onSubmit={() => void handleSubmit()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus KODE"
        message={`Hapus KODE ${deleteTarget?.kode ?? ""} (${deleteTarget?.sizeNorm ?? ""}/${deleteTarget?.proses ?? ""})?`}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
