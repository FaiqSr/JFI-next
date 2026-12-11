"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/client/auth/session";
import { DASHBOARD_MODULES, hasAreaRule } from "@/lib/client/config/areas";
import { deleteRecord, getJobdescOptions, listModule, putData } from "@/lib/client/api";
import { jobDescOptionsFor, PRODUCT_RING } from "@/lib/client/config/options";
import { formatNumber } from "@/lib/client/format/number";
import type { LhpArea, ProductionModule, ProductionRecord } from "@/lib/client/types";
import { DataTable } from "@/components/dashboard/table/DataTable";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { MetricCard } from "@/components/dashboard/ui/MetricCard";
import { DetailModal } from "@/components/dashboard/modals/DetailModal";
import { EditRecordModal } from "@/components/dashboard/modals/EditRecordModal";
import { ConfirmDialog } from "@/components/dashboard/ui/Dialog";
import { exportProductionExcel } from "./export-excel";
import { PRODUCTION_MODULE_CONFIGS } from "./module-configs";

export { rowMinutes, stopColumn, timeColumn } from "./columns";

const LHP_MODULE_AREA: Partial<Record<ProductionModule, LhpArea>> = {
  "ring-satu": "RING_1",
  "ring-dua": "RING_2",
  "ring-tiga": "RING_3",
  se: "SE",
};

export function ProductionModuleView({ module }: { module: ProductionModule }) {
  const config = PRODUCTION_MODULE_CONFIGS[module];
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
      shift?: number;
      hasReject?: boolean;
      productName: string[];
      page: number;
      pageSize: number;
    }) => listModule(module, params),
    [module],
  );
  const serverConfig = useMemo(() => ({ fetcher }), [fetcher]);
  const isRingModule = module === "ring-satu" || module === "ring-dua" || module === "ring-tiga";
  const supportsShiftAndReject = module !== "djg";

  const pageSummary = useMemo(() => {
    let finishGood = 0;
    let reject = 0;
    for (const row of rows) {
      finishGood += Number(row.finishGoodFG ?? row.fg ?? 0) || 0;
      reject += Number(row.reject ?? 0) || 0;
    }
    return { finishGood, reject, count: rows.length };
  }, [rows]);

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
    <div className="animate-rise flex flex-col gap-6">
      <ModuleHeader
        title={config.title}
        badge={config.label}
        description={config.description}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          title="Total baris"
          value={total}
          subtitle="Seluruh data tersimpan"
        />
        <MetricCard
          title="Finish good (halaman)"
          value={formatNumber(pageSummary.finishGood)}
          unit="pcs"
          subtitle={`Dari ${pageSummary.count} baris di halaman ini`}
        />
        <MetricCard
          title="Reject (halaman)"
          value={formatNumber(pageSummary.reject)}
          unit="pcs"
          tone={pageSummary.reject > 0 ? "negative" : "default"}
          subtitle={`Dari ${pageSummary.count} baris di halaman ini`}
        />
      </div>

      <DataTable
        columns={config.columns}
        server={serverConfig}
        title={config.title}
        hideHeader
        searchPlaceholder={config.searchPlaceholder}
        jobDescOptions={jobDescOptions}
        productOptions={isRingModule ? PRODUCT_RING : undefined}
        withQuickFilter
        withShiftFilter={supportsShiftAndReject}
        withRejectFilter={supportsShiftAndReject}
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
        onExport={(params) => exportProductionExcel(module, config.label, params)}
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
        title="Hapus data"
        message={`Hapus data #${deleteTarget?.id ?? ""}? Tindakan ini tidak dapat dibatalkan.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
