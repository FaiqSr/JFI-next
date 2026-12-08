"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CircleDot,
  Hash,
  RefreshCw,
  Save,
} from "lucide-react";
import { Modal } from "./Dialog";
import { getJobdescOptions } from "@/lib/client/api";
import {
  MODULE_AREA,
  SECTION_HINTS,
  SECTION_LABELS,
  moduleFieldsWithJobDesc,
  toPayload,
  type ModuleField,
} from "@/lib/client/config/module-fields";
import { NOTED_RULES, activeNotedRules, requiredNoteFields } from "@/lib/client/config/noted-hints";
import { toHHMM } from "@/lib/client/format/time";
import type { ProductionModule, ProductionRecord } from "@/lib/client/types";

const MODULE_LABEL: Record<ProductionModule, string> = {
  "ring-satu": "Ring 1",
  "ring-dua": "Ring 2",
  "ring-tiga": "Ring 3",
  se: "SE",
  djg: "DJG",
  gnm: "GNM",
};

const MODULE_NOTE_RULES: Partial<Record<ProductionModule, typeof NOTED_RULES.ring>> = {
  "ring-satu": NOTED_RULES.ring,
  "ring-dua": NOTED_RULES.ring,
  "ring-tiga": NOTED_RULES.ring,
  se: NOTED_RULES.se,
  djg: NOTED_RULES.djg,
  gnm: NOTED_RULES.gnm,
};

const SECTION_ORDER: ModuleField["section"][] = [
  "identity",
  "material",
  "time",
  "downtime",
  "result",
  "note",
];

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || String(value).trim() === "";
}

/** Trim a stored time ("HH:MM:SS" / "HH.MM" / "H:MM") to "HH:MM". */
function toTimeInput(value: unknown): string {
  if (value === undefined || value === null) return "";
  const match = /^(\d{1,2})[.:](\d{2})/.exec(String(value).trim());
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : String(value);
}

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
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [jobDescByArea, setJobDescByArea] = useState<Partial<Record<string, string[]>>>({});

  const recordId = record?.id ?? null;

  // Reset transient form state whenever a different record is opened.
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
    if (!open || !area) return;
    let cancelled = false;
    (async () => {
      const list = await getJobdescOptions(area);
      if (!cancelled && list) setJobDescByArea((prev) => ({ ...prev, [area]: list }));
    })();
    return () => {
      cancelled = true;
    };
  }, [open, area]);

  const fields = useMemo(
    () => moduleFieldsWithJobDesc(module, jobDescByArea).filter((f) => !f.readOnly),
    [module, jobDescByArea],
  );

  const valueOf = (field: ModuleField): string => {
    if (field.key in edits) {
      const v = edits[field.key];
      return v === null || v === undefined ? "" : String(v);
    }
    const raw = record?.[field.key];
    if (field.kind === "time") return toTimeInput(raw);
    return raw === null || raw === undefined ? "" : String(raw);
  };

  const formState = useMemo(() => {
    const state: Record<string, unknown> = {};
    for (const field of fields) state[field.key] = valueOf(field);
    return state;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, edits, record]);

  const rules = useMemo(() => MODULE_NOTE_RULES[module] ?? [], [module]);
  const requiredNotes = useMemo(() => requiredNoteFields(rules, formState), [rules, formState]);
  const noteHints = useMemo(() => {
    const hints: Record<string, string> = {};
    for (const rule of activeNotedRules(rules, formState)) hints[rule.noteField] = rule.hint;
    return hints;
  }, [rules, formState]);

  const missingRequired = useMemo(() => {
    const missing: ModuleField[] = [];
    for (const field of fields) {
      if ((field.required || requiredNotes.has(field.key)) && isBlank(valueOf(field))) {
        missing.push(field);
      }
    }
    return missing;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, edits, record, requiredNotes]);

  const missingKeys = useMemo(() => new Set(missingRequired.map((f) => f.key)), [missingRequired]);
  const requiredFields = useMemo(
    () => fields.filter((f) => f.required || requiredNotes.has(f.key)),
    [fields, requiredNotes],
  );
  const requiredDone = requiredFields.length - missingRequired.length;

  const downtimeFields = useMemo(() => fields.filter((f) => f.section === "downtime"), [fields]);
  const downtimeTotal = useMemo(
    () =>
      downtimeFields.reduce((acc, f) => {
        const n = Number(formState[f.key]);
        return Number.isFinite(n) ? acc + n : acc;
      }, 0),
    [downtimeFields, formState],
  );

  const sections = useMemo(() => {
    const bucket = new Map<ModuleField["section"], ModuleField[]>();
    for (const field of fields) {
      const list = bucket.get(field.section) ?? [];
      list.push(field);
      bucket.set(field.section, list);
    }
    return SECTION_ORDER.filter((s) => bucket.has(s)).map((s) => ({
      section: s,
      fields: bucket.get(s)!,
    }));
  }, [fields]);

  function setValue(key: string, raw: string) {
    setEdits((prev) => ({ ...prev, [key]: raw }));
  }

  function handleSave() {
    if (missingRequired.length > 0) {
      setLocalError(`Kolom wajib belum diisi: ${missingRequired.map((f) => f.label).join(", ")}.`);
      return;
    }
    setLocalError(null);

    const normalized: Record<string, unknown> = {};
    for (const field of fields) {
      const raw = formState[field.key];
      if (field.kind === "number") {
        normalized[field.key] = isBlank(raw) ? null : Number(raw);
      } else if (field.kind === "time") {
        const text = toHHMM(String(raw ?? ""));
        normalized[field.key] = text === "" ? null : text;
      } else if (field.key === "shift") {
        // Shift is a numeric code (1/2) even though it renders as a select; the
        // server schema validates it with `z.number()`.
        normalized[field.key] = isBlank(raw) ? null : Number(raw);
      } else if (field.kind === "select" || field.kind === "note" || field.nullable) {
        const text = String(raw ?? "").trim();
        normalized[field.key] = text === "" ? null : text;
      } else {
        normalized[field.key] = String(raw ?? "").trim();
      }
    }
    // Send the whole (normalized) field set — the same shape the reference modal
    // posts. Sending only "touched" keys would produce an empty payload when the
    // user saves without changes, which the update endpoint misreads as a
    // missing record (0 affected rows).
    onSave(toPayload(module, normalized));
  }

  if (!record) return null;

  const shownError = localError ?? error;
  const soNo = String(record.soNo ?? "");

  const renderField = (field: ModuleField) => {
    const hasError = missingKeys.has(field.key);
    const value = valueOf(field);
    const hint = noteHints[field.key];
    const options = field.options ?? [];
    const isSelect = field.kind === "select" || options.length > 0;

    let control: React.ReactElement;
    if (isSelect) {
      const hasCurrent = value !== "" && options.some((o) => o.value === value);
      control = (
        <select
          value={value}
          onChange={(e) => setValue(field.key, e.target.value)}
          aria-invalid={hasError || undefined}
          className={`field-input cursor-pointer${hasError ? " border-red-400!" : ""}`}
        >
          {field.nullable && !field.required && <option value="">- Kosong -</option>}
          {value !== "" && !hasCurrent && <option value={value}>{value}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    } else if (field.kind === "time") {
      control = (
        <input
          type="time"
          value={value}
          onChange={(e) => setValue(field.key, e.target.value)}
          aria-invalid={hasError || undefined}
          className={`field-input${hasError ? " border-red-400!" : ""}`}
        />
      );
    } else if (field.kind === "number") {
      control = (
        <div className="relative">
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(field.key, e.target.value)}
            aria-invalid={hasError || undefined}
            placeholder={field.nullable ? "-" : undefined}
            className={`field-input tabular-nums${field.unit ? " pr-14" : ""}${
              hasError ? " border-red-400!" : ""}
            }`}
          />
          {field.unit ? (
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-semibold text-slate-400">
              {field.unit}
            </span>
          ) : null}
        </div>
      );
    } else if (field.kind === "note") {
      control = (
        <textarea
          rows={2}
          value={value}
          onChange={(e) => setValue(field.key, e.target.value)}
          aria-invalid={hasError || undefined}
          className={`field-input h-auto resize-y py-2${hasError ? " border-red-400!" : ""}`}
        />
      );
    } else {
      control = (
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(field.key, e.target.value)}
          aria-invalid={hasError || undefined}
          className={`field-input${hasError ? " border-red-400!" : ""}`}
        />
      );
    }

    const span = field.span === 2 || field.kind === "note" ? "sm:col-span-2" : "sm:col-span-1";

    return (
      <label key={field.key} className={`field ${span}`}>
        <span className="field-label flex min-h-8 items-end leading-4">
          {field.label}
          {field.required && <span className="text-red-500"> *</span>}
        </span>
        {control}
        {hint ? <span className="text-xs text-amber-600">{hint}</span> : null}
      </label>
    );
  };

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
        requiredFields.length > 0 ? (
          <span
            className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold sm:inline-flex ${
              missingRequired.length === 0
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {missingRequired.length === 0 ? <CheckCircle2 size={12} /> : <CircleDot size={12} />}
            {requiredDone}/{requiredFields.length} wajib
          </span>
        ) : null
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-xs text-slate-500">
            {missingRequired.length > 0 ? (
              <>
                <span className="font-bold text-slate-700">{missingRequired.length} kolom wajib</span>{" "}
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
              onClick={handleSave}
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

        {sections.map(({ section, fields: groupFields }) => {
          const isDowntime = section === "downtime";
          const missingInGroup = groupFields.filter((f) => missingKeys.has(f.key)).length;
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

              {isDowntime ? (
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
                  {groupFields.map(renderField)}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 p-4 sm:grid-cols-2">
                  {groupFields.map(renderField)}
                </div>
              )}

              {isDowntime ? (
                <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-2.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Total Stop
                  </span>
                  <span className="text-sm font-extrabold tabular-nums text-slate-900">
                    {downtimeTotal.toLocaleString("id-ID")} menit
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
