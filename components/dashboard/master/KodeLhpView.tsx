"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Search, X } from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { createKode, deleteKode, getNamaMc, listKode, updateKode } from "@/lib/client/api";
import { allowedAreas, LHP_AREAS } from "@/lib/client/config/areas";
import { useUrlFilterSync } from "@/lib/client/hooks/use-url-filters";
import type { KodeLhpRow, LhpArea, Pagination } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { ConfirmDialog } from "@/components/dashboard/ui/Dialog";
import { ReportAreaPills } from "@/components/dashboard/lhp/ReportFilterCard";
import { ActiveFilterChips, type FilterChipItem } from "@/components/dashboard/filters/ActiveFilterChips";
import { FilterDrawer, MobileFilterTrigger } from "@/components/dashboard/filters/FilterDrawer";
import { SearchableSelectFilter } from "@/components/dashboard/filters/SearchableSelectFilter";
import { TableEmptyState } from "@/components/dashboard/filters/TableEmptyState";
import { TableSkeletonRows } from "@/components/dashboard/filters/TableSkeletonRows";
import { EMPTY_KODE_FORM, KodeFormModal, type KodeFormState } from "./KodeFormModal";

const PAGE_SIZE = 25;
type StFilter = "" | "yes" | "no";

const ST_CHOICES: { value: StFilter; label: string }[] = [
  { value: "", label: "Semua ST" },
  { value: "yes", label: "Ada ST" },
  { value: "no", label: "Tanpa ST" },
];

function getColumns(canManage: boolean): string[] {
  return ["Kode", "Nama MC", "Size", "Proses produksi", "ST", ...(canManage ? ["Aksi"] : [])];
}

export function KodeLhpView({ embedded = false }: { embedded?: boolean }) {
  const { user } = useSession();
  const urlParams = useSearchParams();

  const allowedLhpAreas = useMemo<LhpArea[]>(() => {
    const rules = allowedAreas(user).filter((code): code is LhpArea =>
      (LHP_AREAS as readonly string[]).includes(code),
    );
    return rules.length > 0 ? rules : [...LHP_AREAS];
  }, [user]);
  const lockedArea = allowedLhpAreas.length === 1 ? allowedLhpAreas[0] : null;
  const canManage = hasPermission(user, PERM.LHP_MASTER_MANAGE);

  const urlArea = urlParams.get("area");
  const initialArea: LhpArea =
    lockedArea ??
    (urlArea && allowedLhpAreas.includes(urlArea as LhpArea)
      ? (urlArea as LhpArea)
      : allowedLhpAreas[0]);
  const initialSearch = urlParams.get("search") ?? "";
  const initialNamaMc = urlParams.get("namaMc") ?? "";
  const rawHasSt = urlParams.get("hasSt");
  const initialHasSt: StFilter = rawHasSt === "yes" || rawHasSt === "no" ? rawHasSt : "";
  const initialPage = Math.max(1, Number.parseInt(urlParams.get("page") ?? "1", 10) || 1);

  const [area, setArea] = useState<LhpArea>(initialArea);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [namaMc, setNamaMc] = useState(initialNamaMc);
  const [hasSt, setHasSt] = useState<StFilter>(initialHasSt);
  const [namaMcOptions, setNamaMcOptions] = useState<string[]>([]);
  const [page, setPage] = useState(initialPage);
  const [rows, setRows] = useState<KodeLhpRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: initialPage,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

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

  useEffect(() => {
    if (searchInput === search) return;
    const timer = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useUrlFilterSync({
    area: lockedArea ? undefined : area !== allowedLhpAreas[0] ? area : undefined,
    search: search || undefined,
    namaMc: namaMc || undefined,
    hasSt: hasSt || undefined,
    page: page > 1 ? String(page) : undefined,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const names = await getNamaMc(area);
        if (!cancelled) setNamaMcOptions(names);
      } catch {
        if (!cancelled) setNamaMcOptions([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [area, reloadToken]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listKode({
        area,
        search: search || undefined,
        namaMc: namaMc || undefined,
        hasSt: hasSt || undefined,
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
  }, [area, search, namaMc, hasSt, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadToken]);

  function handleAreaChange(next: LhpArea) {
    setArea(next);
    setNamaMc("");
    setPage(1);
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  function resetAllFilters() {
    setSearchInput("");
    setSearch("");
    setNamaMc("");
    setHasSt("");
    setPage(1);
  }

  const mcSelectOptions = useMemo(
    () => namaMcOptions.map((name) => ({ label: name, value: name })),
    [namaMcOptions],
  );

  const activeFilterCount = (search ? 1 : 0) + (namaMc ? 1 : 0) + (hasSt ? 1 : 0);

  const chips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = [];
    if (search) {
      items.push({ id: "search", label: "Cari", value: search, onRemove: clearSearch });
    }
    if (namaMc) {
      items.push({
        id: "namaMc",
        label: "Nama MC",
        value: namaMc,
        onRemove: () => {
          setNamaMc("");
          setPage(1);
        },
      });
    }
    if (hasSt) {
      items.push({
        id: "hasSt",
        label: "Status ST",
        value: hasSt === "yes" ? "Ada ST" : "Tanpa ST",
        onRemove: () => {
          setHasSt("");
          setPage(1);
        },
      });
    }
    return items;
  }, [search, namaMc, hasSt]);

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

  function renderSecondaryFilters(isDrawer: boolean) {
    return (
      <>
        <div className={isDrawer ? "field" : ""}>
          {isDrawer ? <span className="field-label">Nama MC</span> : null}
          <SearchableSelectFilter
            label="Nama MC"
            options={mcSelectOptions}
            selected={namaMc}
            onChange={(next) => {
              setNamaMc(next);
              setPage(1);
            }}
            searchPlaceholder="Cari nama mesin..."
            allLabel="Semua mesin"
            fullWidth={isDrawer}
          />
        </div>

        <div className={isDrawer ? "field" : ""}>
          {isDrawer ? <span className="field-label">Status Standard Time (ST)</span> : null}
          <div className="tab-bar" role="group" aria-label="Filter status ST">
            {ST_CHOICES.map((item) => {
              const active = hasSt === item.value;
              return (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setHasSt(item.value);
                    setPage(1);
                  }}
                  className={`tab-item h-7 px-2.5 text-xs ${active ? "tab-item-active" : ""}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </>
    );
  }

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

      <div className="card-panel overflow-hidden" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-3">
          <ReportAreaPills<LhpArea>
            value={area}
            lockedArea={lockedArea}
            onChange={handleAreaChange}
          />

          {embedded && canManage ? (
            <button type="button" onClick={openCreate} className="btn btn-primary btn-default">
              <Plus size={15} strokeWidth={1.5} />
              Tambah kode
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-b border-neutral-200/80 bg-neutral-50/40 px-4 py-3">
          <div className="control min-w-44 flex-1 lg:max-w-72">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari kode, size, proses, atau mesin"
              aria-label="Cari kode, size, proses, atau mesin"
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

          <div className="hidden flex-wrap items-center gap-2.5 lg:flex">
            {renderSecondaryFilters(false)}
          </div>

          <MobileFilterTrigger
            activeCount={(namaMc ? 1 : 0) + (hasSt ? 1 : 0)}
            onOpen={() => setDrawerOpen(true)}
          />
        </div>

        <ActiveFilterChips
          chips={chips}
          onResetAll={resetAllFilters}
          resultSummary={
            loading ? "Memuat..." : `${pagination.total.toLocaleString("id-ID")} baris`
          }
        />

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
                <TableSkeletonRows colSpan={columns.length} />
              ) : rows.length === 0 ? (
                <TableEmptyState
                  colSpan={columns.length}
                  hasActiveFilters={activeFilterCount > 0}
                  emptyTitle="Tidak ada data KODE LHP."
                  onResetFilters={resetAllFilters}
                />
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

      <FilterDrawer
        open={drawerOpen}
        title="Filter Master KODE LHP"
        activeCount={activeFilterCount}
        onClose={() => setDrawerOpen(false)}
        onReset={resetAllFilters}
      >
        {renderSecondaryFilters(true)}
      </FilterDrawer>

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
