"use client";

import { AlertCircle, CheckCircle2, CircleDot, Hash, RefreshCw, Save } from "lucide-react";
import { Modal } from "@/components/dashboard/ui/Dialog";
import { SECTION_HINTS, SECTION_LABELS } from "@/lib/client/config/module-fields";
import type { ProductionModule, ProductionRecord } from "@/lib/client/types";
import { EditRecordField } from "./EditRecordField";
import { useEditRecordForm } from "./useEditRecordForm";

const MODULE_LABEL: Record<ProductionModule, string> = {
  "ring-satu": "Ring 1",
  "ring-dua": "Ring 2",
  "ring-tiga": "Ring 3",
  se: "SE",
  djg: "DJG",
  gnm: "GNM",
};

export function EditRecordModal({
  open,
  module,
  record,
  saving,
  error,
  onClose,
  onSave,
}: {
  open: boolean;
  module: ProductionModule;
  record: ProductionRecord | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const form = useEditRecordForm({ open, module, record, onSave });

  if (!record) return null;

  const shownError = form.localError ?? error;
  const soNo = String(record.soNo ?? "");

  return (
    <Modal
      open={open}
      title={`Ubah ${MODULE_LABEL[module]}`}
      onClose={onClose}
      wide
      header={
        <div className="min-w-0">
          <p className="eyebrow">Ubah Lembar Kerja</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
              {MODULE_LABEL[module]}
            </h3>
            {soNo ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                <Hash size={11} className="text-slate-400" />
                {soNo}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Nama operator tidak dapat diubah dari dashboard.
          </p>
        </div>
      }
      headerExtra={
        form.requiredFields.length > 0 ? (
          <span
            className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold sm:inline-flex ${
              form.missingRequired.length === 0
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {form.missingRequired.length === 0 ? <CheckCircle2 size={12} /> : <CircleDot size={12} />}
            {form.requiredDone}/{form.requiredFields.length} wajib
          </span>
        ) : null
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-xs text-slate-500">
            {form.missingRequired.length > 0 ? (
              <>
                <span className="font-bold text-slate-700">{form.missingRequired.length} kolom wajib</span>{" "}
                belum diisi.
              </>
            ) : (
              <>
                <span className="font-bold text-emerald-700">Semua kolom wajib terisi.</span> Periksa
                kembali sebelum menyimpan.
              </>
            )}
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} disabled={saving} className="btn btn-secondary btn-default">
              Batal
            </button>
            <button
              type="button"
              onClick={form.submit}
              disabled={saving}
              className="btn btn-primary btn-primary-size"
            >
              {saving ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Save size={14} />
                  Simpan Perubahan
                </>
              )}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {shownError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{shownError}</span>
          </div>
        ) : null}

        {form.sections.map(({ section, fields: groupFields }) => {
          const isDowntime = section === "downtime";
          const missingInGroup = groupFields.filter((field) => form.missingKeys.has(field.key)).length;
          return (
            <section key={section} className="rounded-xl border border-slate-200 bg-slate-50/60">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                    {SECTION_LABELS[section]}
                  </h4>
                  {missingInGroup > 0 ? (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 ring-1 ring-inset ring-red-200">
                      {missingInGroup} wajib
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-slate-500">{SECTION_HINTS[section]}</p>
              </div>

              <div
                className={
                  isDowntime
                    ? "grid grid-cols-2 gap-x-4 gap-y-3 p-4 sm:grid-cols-3 lg:grid-cols-6"
                    : "grid grid-cols-1 gap-x-4 gap-y-3 p-4 sm:grid-cols-2"
                }
              >
                {groupFields.map((field) => (
                  <EditRecordField
                    key={field.key}
                    field={field}
                    value={form.getFieldValue(field)}
                    hasError={form.missingKeys.has(field.key)}
                    hint={form.noteHints[field.key]}
                    onChange={(nextValue) => form.setValue(field.key, nextValue)}
                  />
                ))}
              </div>

              {isDowntime ? (
                <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-2.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Total Stop
                  </span>
                  <span className="text-sm font-extrabold tabular-nums text-slate-900">
                    {form.downtimeTotal.toLocaleString("id-ID")} menit
                  </span>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
    </Modal>
  );
}
