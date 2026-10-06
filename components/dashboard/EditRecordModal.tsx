"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal } from "./Dialog";
import { getJobdescOptions } from "@/lib/client/api";
import {
  MODULE_AREA,
  SECTION_LABELS,
  moduleFields,
  toPayload,
  type ModuleField,
} from "@/lib/client/module-fields";
import { jobDescOptionsFor, type Option } from "@/lib/client/options";
import type { ProductionModule, ProductionRecord } from "@/lib/client/types";

/**
 * Editable record form.
 *
 * Fields are grouped into the same sections the detail view uses, so the two
 * modals read as one system. Job Description is a dropdown whose values come
 * from the LHP master API (the same source the production-entry pages use).
 */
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
  const fields = useMemo(() => moduleFields(module).filter((f) => !f.readOnly), [module]);
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [jobDescList, setJobDescList] = useState<string[] | null>(null);

  const recordId = record?.id ?? null;

  // Reset transient form state whenever a different record is opened.
  // Deferred so the effect body does not call setState synchronously.
  useEffect(() => {
    const id = setTimeout(() => {
      setEdits({});
      setLocalError(null);
    }, 0);
    return () => clearTimeout(id);
  }, [recordId, module]);

  // Load the live job-description catalogue for this module's area.
  const area = MODULE_AREA[module];
  useEffect(() => {
    if (!open || !area) {
      const id = setTimeout(() => setJobDescList(null), 0);
      return () => clearTimeout(id);
    }
    let cancelled = false;
    (async () => {
      const list = await getJobdescOptions(area);
      if (!cancelled) setJobDescList(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, area]);

  const valueOf = (key: string): string => {
    if (key in edits) return String(edits[key] ?? "");
    const raw = record?.[key];
    return raw === null || raw === undefined ? "" : String(raw);
  };

  const jobDescOptions: Option[] = useMemo(
    () => jobDescOptionsFor(module, jobDescList, valueOf("jobDescription")),
    // `valueOf` derives from `edits`/`record`, both listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [module, jobDescList, edits, record],
  );

  function setValue(key: string, value: string, kind: ModuleField["kind"]) {
    if (kind === "number") {
      const n = value === "" ? null : Math.floor(Number(value));
      setEdits((prev) => ({ ...prev, [key]: Number.isFinite(n as number) ? n : null }));
      return;
    }
    setEdits((prev) => ({ ...prev, [key]: value }));
  }

  function handleSave() {
    const payload = toPayload(module, edits);
    // Required-ish guard: identity text fields must not be blank when present.
    for (const key of ["soNo", "size", "class"]) {
      if (key in payload && String(payload[key] ?? "").trim() === "") {
        setLocalError(`Field ${key} tidak boleh kosong.`);
        return;
      }
    }
    setLocalError(null);
    onSave(payload);
  }

  if (!record) return null;

  const sections = [...new Set(fields.map((f) => f.section))];

  return (
    <Modal
      open={open}
      title="Edit Record"
      subtitle="Perubahan langsung tersimpan ke database produksi."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn btn-primary btn-primary-size"
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        {error || localError ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {localError ?? error}
          </div>
        ) : null}

        {sections.map((section) => {
          const sectionFields = fields.filter((f) => f.section === section);
          return (
            <section key={section} className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <p className="eyebrow text-slate-500">{SECTION_LABELS[section]}</p>
                <span className="h-px flex-1 bg-slate-200" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {sectionFields.map((field) => (
                  <FieldControl
                    key={field.key}
                    field={field}
                    value={valueOf(field.key)}
                    onChange={(v) => setValue(field.key, v, field.kind)}
                    options={field.key === "jobDescription" ? jobDescOptions : undefined}
                  />
                ))}
              </div>
            </section>
          );
        })}

        <p className="text-xs text-slate-400">
          Nama operator tidak dapat diubah dari dashboard.
        </p>
      </div>
    </Modal>
  );
}

/** One labelled control; chooses textarea / select / input by field kind. */
function FieldControl({
  field,
  value,
  onChange,
  options,
}: {
  field: ModuleField;
  value: string;
  onChange: (value: string) => void;
  options?: Option[];
}) {
  const span = field.span === 2 || field.kind === "note" ? "sm:col-span-2" : "sm:col-span-1";

  return (
    <label className={`field ${span}`}>
      <span className="field-label">{field.label}</span>
      {field.kind === "note" ? (
        <textarea
          rows={2}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field-input h-auto resize-y py-2"
        />
      ) : field.kind === "select" && options ? (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field-input appearance-none pr-8"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.kind === "number" ? "number" : field.kind === "time" ? "time" : "text"}
          min={field.kind === "number" ? 0 : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field-input"
        />
      )}
    </label>
  );
}
