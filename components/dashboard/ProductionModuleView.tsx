"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Hash, Package, TrendingUp, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import * as XLSX from "xlsx";
import { useSession } from "@/lib/client/auth/session";
import { DASHBOARD_MODULES, hasAreaRule } from "@/lib/client/config/areas";
import { deleteRecord, getJobdescOptions, getModuleExport, listModule, putData } from "@/lib/client/api";
import { buildExportRows } from "@/lib/client/config/export-columns";
import { jobDescOptionsFor } from "@/lib/client/config/options";
import { minutesToHours } from "@/lib/client/format/time";
import type { LhpArea, ProductionModule, ProductionRecord } from "@/lib/client/types";
import { DataTable, type DataTableColumn } from "@/components/dashboard/DataTable";
import { ModuleHeader } from "@/components/dashboard/ModuleHeader";
import { DetailModal } from "@/components/dashboard/DetailModal";
import { EditRecordModal } from "@/components/dashboard/EditRecordModal";
import { ConfirmDialog } from "@/components/dashboard/Dialog";

function fmtNumber(value: unknown): string {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "-";
  return n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

/** Default "waktu" column renderer shared by every production module table. */
function TimeCell({ value }: { value: unknown }) {
  const total = Number(value ?? 0) || 0;
  return (
    <span className="tabular-nums">
      {total > 0 ? `${total} menit` : "-"}
      {total > 0 ? <span className="text-slate-400"> · {minutesToHours(total)}</span> : null}
    </span>
  );
}

/**
 * ISO timestamp -> `YYYY-MM-DD` (the date part only). Production entry rows
 * carry `createdAt`; the LHP report is the only place that pre-slices a
 * `tanggal` field, so the tables must derive the date here.
 */
function dateOf(row: ProductionRecord): string {
  const raw = (row.createdAt ?? row.created_at ?? row.tanggal) as string | undefined;
  if (!raw) return "-";
  const value = String(raw);
  // `2026-09-29T01:50:09.000Z` or `2026-09-29 01:50:09` -> `2026-09-29`.
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : value;
}

/** Leading timestamp column: the entry date plus the derived time window. */
export function timeColumn(): DataTableColumn<ProductionRecord> {
  return {
    key: "createdAt",
    header: "Tanggal",
    render: (row) => (
      <div className="flex flex-col">
        <span className="font-semibold text-slate-800">{dateOf(row)}</span>
        <span className="text-[11px] tabular-nums text-slate-400">
          {row.timeStart ? `${String(row.timeStart)} – ${String(row.timeEnd ?? "")}` : "-"}
        </span>
      </div>
    ),
  };
}

/** Non-productive breakdown cell (total A–F minutes). */
export function stopColumn(): DataTableColumn<ProductionRecord> {
  return {
    key: "totalStop",
    header: "Total Stop",
    render: (row) => (
      <TimeCell
        value={
          (Number(row.gantiOrderA ?? 0) || 0) +
          (Number(row.repairB ?? 0) || 0) +
          (Number(row.materialTungguC ?? 0) || 0) +
          (Number(row.operatorD ?? 0) || 0) +
          (Number(row.maintenanceE ?? 0) || 0) +
          (Number(row.checkingF ?? 0) || 0)
        }
      />
    ),
  };
}

const LHP_MODULE_AREA: Partial<Record<ProductionModule, LhpArea>> = {
  "ring-satu": "RING_1",
  "ring-dua": "RING_2",
  "ring-tiga": "RING_3",
  se: "SE",
};

/** Generic production module shell: header, KPI strip, data panel and modals. */
export function ProductionModuleView({
  module,
  icon,
  label,
  title,
  description,
  columns,
  searchPlaceholder,
}: {
  module: ProductionModule;
  icon?: LucideIcon;
  label: string;
  title: string;
  description?: string;
  columns: DataTableColumn<ProductionRecord>[];
  searchPlaceholder?: string;
}) {
  const { user } = useSession();
  const areaCode = DASHBOARD_MODULES.find((m) => m.slug === module)?.code;
  const canEdit = areaCode ? hasAreaRule(user, areaCode, "update") : false;
  const canDelete = areaCode ? hasAreaRule(user, areaCode, "delete") : false;

  const [detail, setDetail] = useState<ProductionRecord | null>(null);
  const [editTarget, setEditTarget] = useState<ProductionRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductionRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [total, setTotal] = useState(0);
  const [rows, setRows] = useState<ProductionRecord[]>([]);
  const [liveJobDescs, setLiveJobDescs] = useState<string[] | null>(null);

  const lhpArea = LHP_MODULE_AREA[module];
  useEffect(() => {
    if (!lhpArea) return;
    let cancelled = false;
    (async () => {
      const list = await getJobdescOptions(lhpArea);
      if (!cancelled) setLiveJobDescs(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [lhpArea]);

  const jobDescOptions = useMemo(
    () => jobDescOptionsFor(module, liveJobDescs),
    [module, liveJobDescs],
  );

  const fetcher = useCallback(
    async (params: {
      search: string;
      dateFrom: string;
      dateTo: string;
      jobDesc: string[];
      page: number;
      pageSize: number;
    }) => listModule(module, params),
    [module],
  );

  const serverConfig = useMemo(() => ({ fetcher }), [fetcher]);

  // KPI strip aggregates the rows the table currently holds (server mode: the
  // active page), so numbers always match what the operator sees.
  const sums = useMemo(() => {
    let fg = 0;
    let reject = 0;
    for (const row of rows) {
      fg += Number(row.finishGoodFG ?? 0) || 0;
      reject += Number(row.reject ?? 0) || 0;
    }
    return { fg, reject, count: rows.length };
  }, [rows]);

  const kpis: { id: string; label: string; value: string; icon: LucideIcon; hint: string }[] = [
    {
      id: "total",
      label: "Total Baris",
      value: total.toLocaleString("id-ID"),
      icon: Hash,
      hint: "Seluruh data tersimpan",
    },
    {
      id: "fg",
      label: "Finish Good (halaman)",
      value: fmtNumber(sums.fg),
      icon: TrendingUp,
      hint: `Dari ${sums.count} baris di halaman ini`,
    },
    {
      id: "reject",
      label: "Reject (halaman)",
      value: fmtNumber(sums.reject),
      icon: XCircle,
      hint: `Dari ${sums.count} baris di halaman ini`,
    },
  ];

  async function handleSave(payload: Record<string, unknown>) {
    if (!editTarget) return;
    setSaving(true);
    setEditError(null);
    const result = await putData(module, editTarget.id, payload);
    setSaving(false);
    if (result.ok) {
      setEditTarget(null);
      setReloadToken((t) => t + 1);
    } else {
      setEditError(result.details ? `${result.error}: ${result.details}` : result.error);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const result = await deleteRecord(module, deleteTarget.id);
    setDeleteTarget(null);
    if (result.ok) setReloadToken((t) => t + 1);
  }

  /**
   * Fixed-header Excel export for the whole area. Fetches every row for the
   * active filter (server cap), maps it into the area's factory sheet, and
   * downloads it. Warns when the server clipped the result.
   */
  async function handleExport(params: { search: string; dateFrom: string; dateTo: string; jobDesc: string[] }) {
    const result = await getModuleExport(module, {
      search: params.search || undefined,
      dateFrom: params.dateFrom || undefined,
      dateTo: params.dateTo || undefined,
      jobDesc: params.jobDesc.length > 0 ? params.jobDesc : undefined,
    });
    if (result.data.length === 0) {
      throw new Error("Tidak ada data untuk diekspor pada filter ini.");
    }
    const sheetRows = buildExportRows(module, result.data);
    const sheet = XLSX.utils.json_to_sheet(sheetRows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, label.slice(0, 31));
    const stamp = new Date().toISOString().slice(0, 10);
    const safeLabel = label.replace(/[^\w-]+/g, "_");
    XLSX.writeFile(book, `${safeLabel}_produksi_${stamp}.xlsx`);
    if (result.truncated) {
      // Surface the cap so the operator knows the file is not the full set.
      throw new Error(
        `Data melebihi batas ekspor — hanya sebagian baris disertakan. Persempit rentang tanggal.`,
      );
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Level 1 — Page header */}
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <p className="eyebrow">Produksi · Lembar Kerja</p>
          <div className="mt-2">
            <ModuleHeader icon={icon} title={title} description={description} />
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
          <Package size={12} className="text-slate-400" />
          {label}
        </span>
      </header>

      {/* Level 2 — KPI strip */}
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.id} className="card-panel animate-rise flex items-start gap-3 px-5 py-4">
              <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                <Icon size={16} />
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{kpi.label}</dt>
                <dd className="mt-0.5 text-2xl font-extrabold tabular-nums text-slate-900">{kpi.value}</dd>
                <p className="mt-0.5 text-xs text-slate-400">{kpi.hint}</p>
              </div>
            </div>
          );
        })}
      </dl>

      {/* Level 3 — Data panel */}
      <DataTable
        columns={columns}
        server={serverConfig}
        title={title}
        hideHeader
        searchPlaceholder={searchPlaceholder}
        jobDescOptions={jobDescOptions}
        withQuickFilter
        onDetail={(row) => setDetail(row)}
        onEdit={(row) => {
          setEditError(null);
          setEditTarget(row);
        }}
        onDelete={(row) => setDeleteTarget(row)}
        canEdit={canEdit}
        canDelete={canDelete}
        reloadToken={reloadToken}
        onTotalChange={setTotal}
        onRowsChange={setRows}
        onExport={handleExport}
      />

      <DetailModal open={Boolean(detail)} module={module} record={detail} onClose={() => setDetail(null)} />
      <EditRecordModal
        open={Boolean(editTarget)}
        module={module}
        record={editTarget}
        saving={saving}
        error={editError}
        onClose={() => setEditTarget(null)}
        onSave={handleSave}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Record"
        message={`Hapus record #${deleteTarget?.id ?? ""}? Tindakan ini tidak dapat dibatalkan.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/** Shared column builders for the ring/SE/GNM tables. */
export function rowMinutes(row: ProductionRecord): string {
  const total =
    Number(row.gantiOrderA ?? 0) +
    Number(row.repairB ?? 0) +
    Number(row.materialTungguC ?? 0) +
    Number(row.operatorD ?? 0) +
    Number(row.maintenanceE ?? 0) +
    Number(row.checkingF ?? 0);
  return minutesToHours(total);
}
