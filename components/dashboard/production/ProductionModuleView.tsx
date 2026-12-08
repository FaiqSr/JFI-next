"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Hash, Package, TrendingUp, XCircle, type LucideIcon } from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { DASHBOARD_MODULES, hasAreaRule } from "@/lib/client/config/areas";
import { deleteRecord, getJobdescOptions, listModule, putData } from "@/lib/client/api";
import { jobDescOptionsFor } from "@/lib/client/config/options";
import { formatNumber } from "@/lib/client/format/number";
import type { LhpArea, ProductionModule, ProductionRecord } from "@/lib/client/types";
import { DataTable, type DataTableColumn } from "@/components/dashboard/table/DataTable";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { DetailModal } from "@/components/dashboard/modals/DetailModal";
import { EditRecordModal } from "@/components/dashboard/modals/EditRecordModal";
import { ConfirmDialog } from "@/components/dashboard/ui/Dialog";
import { exportProductionExcel } from "./export-excel";

export { rowMinutes, stopColumn, timeColumn } from "./columns";

const LHP_MODULE_AREA: Partial<Record<ProductionModule, LhpArea>> = {
  "ring-satu": "RING_1",
  "ring-dua": "RING_2",
  "ring-tiga": "RING_3",
  se: "SE",
};

/** Shell modul produksi: header halaman, ringkasan KPI halaman aktif, tabel server, dan modal CRUD. */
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

  const [detailTarget, setDetailTarget] = useState<ProductionRecord | null>(null);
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

  const pageSummary = useMemo(() => {
    let finishGood = 0;
    let reject = 0;
    for (const row of rows) {
      finishGood += Number(row.finishGoodFG ?? 0) || 0;
      reject += Number(row.reject ?? 0) || 0;
    }
    return { finishGood, reject, count: rows.length };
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
      value: formatNumber(pageSummary.finishGood),
      icon: TrendingUp,
      hint: `Dari ${pageSummary.count} baris di halaman ini`,
    },
    {
      id: "reject",
      label: "Reject (halaman)",
      value: formatNumber(pageSummary.reject),
      icon: XCircle,
      hint: `Dari ${pageSummary.count} baris di halaman ini`,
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
      setReloadToken((token) => token + 1);
    } else {
      setEditError(result.details ? `${result.error}: ${result.details}` : result.error);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const result = await deleteRecord(module, deleteTarget.id);
    setDeleteTarget(null);
    if (result.ok) setReloadToken((token) => token + 1);
  }

  return (
    <div className="flex flex-col gap-5">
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

      <DataTable
        columns={columns}
        server={serverConfig}
        title={title}
        hideHeader
        searchPlaceholder={searchPlaceholder}
        jobDescOptions={jobDescOptions}
        withQuickFilter
        onDetail={(row) => setDetailTarget(row)}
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
        onExport={(params) => exportProductionExcel(module, label, params)}
      />

      <DetailModal
        open={Boolean(detailTarget)}
        module={module}
        record={detailTarget}
        onClose={() => setDetailTarget(null)}
      />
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
