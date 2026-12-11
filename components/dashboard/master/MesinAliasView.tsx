"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Search, X } from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import {
  createMesinAlias,
  deleteMesinAlias,
  getNamaMc,
  listMesinAlias,
  updateMesinAlias,
} from "@/lib/client/api";
import { allowedAreas, LHP_AREAS } from "@/lib/client/config/areas";
import { useUrlFilterSync } from "@/lib/client/hooks/use-url-filters";
import type { LhpArea, MesinAliasRow, Pagination } from "@/lib/client/types";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { ReportAreaPills } from "@/components/dashboard/lhp/ReportFilterCard";
import { ActiveFilterChips, type FilterChipItem } from "@/components/dashboard/filters/ActiveFilterChips";
import { FilterDrawer, MobileFilterTrigger } from "@/components/dashboard/filters/FilterDrawer";
import { SearchableSelectFilter } from "@/components/dashboard/filters/SearchableSelectFilter";
import { TableEmptyState } from "@/components/dashboard/filters/TableEmptyState";
import { TableSkeletonRows } from "@/components/dashboard/filters/TableSkeletonRows";
import {
  MesinAliasDeleteModal,
  MesinAliasFormModal,
  type MesinAliasFormState,
} from "./MesinAliasModals";

const PAGE_SIZE = 25;
type MappingStatus = "" | "mapped" | "draft";

const STATUS_CHOICES: { value: MappingStatus; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "mapped", label: "Terpetakan" },
  { value: "draft", label: "Draft" },
];

export function MesinAliasView({ embedded = false }: { embedded?: boolean }) {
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
  const rawStatus = urlParams.get("status");
  const initialStatus: MappingStatus =
    rawStatus === "mapped" || rawStatus === "draft" ? rawStatus : "";
  const initialNamaMc = initialStatus === "draft" ? "" : (urlParams.get("namaMc") ?? "");
  const initialPage = Math.max(1, Number.parseInt(urlParams.get("page") ?? "1", 10) || 1);

  const [area, setArea] = useState<LhpArea>(initialArea);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState<MappingStatus>(initialStatus);
  const [namaMc, setNamaMc] = useState(initialNamaMc);
  const [page, setPage] = useState(initialPage);
  const [rows, setRows] = useState<MesinAliasRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: initialPage,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [namaMcOptions, setNamaMcOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [form, setForm] = useState<MesinAliasFormState>({ jobdesc: "", namaMc: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingRow, setDeletingRow] = useState<MesinAliasRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    status: status || undefined,
    namaMc: namaMc || undefined,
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
      const list = await listMesinAlias({
        area,
        search: search || undefined,
        status: status || undefined,
        namaMc: status === "draft" ? undefined : namaMc || undefined,
        page,
        pageSize: PAGE_SIZE,
      });
      setRows(list.data);
      setPagination(list.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat master mesin alias");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [area, search, status, namaMc, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, reloadToken]);

  function handleAreaChange(next: LhpArea) {
    setArea(next);
    setNamaMc("");
    setPage(1);
  }

  function handleStatusChange(next: MappingStatus) {
    setStatus(next);
    if (next === "draft") setNamaMc("");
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
    setStatus("");
    setNamaMc("");
    setPage(1);
  }

  const mcSelectOptions = useMemo(
    () => namaMcOptions.map((name) => ({ label: name, value: name })),
    [namaMcOptions],
  );

  const activeFilterCount = (search ? 1 : 0) + (status ? 1 : 0) + (namaMc ? 1 : 0);

  const chips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = [];
    if (search) {
      items.push({ id: "search", label: "Cari", value: search, onRemove: clearSearch });
    }
    if (status) {
      items.push({
        id: "status",
        label: "Status",
        value: status === "mapped" ? "Terpetakan" : "Draft",
        onRemove: () => {
          setStatus("");
          setPage(1);
        },
      });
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
    return items;
  }, [search, status, namaMc]);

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

  function renderSecondaryFilters(isDrawer: boolean) {
    return (
      <>
        <div className={isDrawer ? "field" : ""}>
          {isDrawer ? <span className="field-label">Status pemetaan</span> : null}
          <div className="tab-bar" role="group" aria-label="Filter status pemetaan">
            {STATUS_CHOICES.map((item) => {
              const active = status === item.value;
              return (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleStatusChange(item.value)}
                  className={`tab-item h-7 px-2.5 text-xs ${active ? "tab-item-active" : ""}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {status !== "draft" ? (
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
        ) : null}
      </>
    );
  }

  const colSpan = canManage ? 4 : 3;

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
              Tambah job desc
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-b border-neutral-200/80 bg-neutral-50/40 px-4 py-3">
          <div className="control min-w-44 flex-1 lg:max-w-72">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari job desc atau mesin"
              aria-label="Cari job desc atau mesin"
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
            activeCount={(status ? 1 : 0) + (namaMc ? 1 : 0)}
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
                <TableSkeletonRows colSpan={colSpan} />
              ) : rows.length === 0 ? (
                <TableEmptyState
                  colSpan={colSpan}
                  hasActiveFilters={activeFilterCount > 0}
                  emptyTitle="Tidak ada data mesin alias."
                  onResetFilters={resetAllFilters}
                />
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
        title="Filter Master Job Desc"
        activeCount={activeFilterCount}
        onClose={() => setDrawerOpen(false)}
        onReset={resetAllFilters}
      >
        {renderSecondaryFilters(true)}
      </FilterDrawer>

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
