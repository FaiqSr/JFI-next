"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getJobdescOptions } from "@/lib/client/api";
import {
  MODULE_AREA,
  moduleFieldsWithJobDesc,
  toPayload,
  type ModuleField,
} from "@/lib/client/config/module-fields";
import { NOTED_RULES, activeNotedRules, requiredNoteFields } from "@/lib/client/config/noted-hints";
import { toHHMM } from "@/lib/client/format/time";
import type { ProductionModule, ProductionRecord } from "@/lib/client/types";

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

/** Memotong waktu tersimpan ("HH:MM:SS" / "HH.MM" / "H:MM") menjadi "HH:MM". */
function toTimeInput(value: unknown): string {
  if (value === undefined || value === null) return "";
  const match = /^(\d{1,2})[.:](\d{2})/.exec(String(value).trim());
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : String(value);
}

/**
 * Mengelola state, aturan catatan wajib (`NONE_OPTION`), dan normalisasi payload
 * untuk modal edit record produksi.
 */
export function useEditRecordForm({
  open,
  module,
  record,
  onSave,
}: {
  open: boolean;
  module: ProductionModule;
  record: ProductionRecord | null;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const [localError, setLocalError] = useState<string | null>(null);
  const [jobDescByArea, setJobDescByArea] = useState<Partial<Record<string, string[]>>>({});

  const recordId = record?.id ?? null;

  useEffect(() => {
    const timer = setTimeout(() => {
      setEdits({});
      setLocalError(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [recordId, module]);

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
    () => moduleFieldsWithJobDesc(module, jobDescByArea).filter((field) => !field.readOnly),
    [module, jobDescByArea],
  );

  const getFieldValue = useCallback(
    (field: ModuleField): string => {
      if (field.key in edits) {
        const edited = edits[field.key];
        return edited === null || edited === undefined ? "" : String(edited);
      }
      const raw = record?.[field.key];
      if (field.kind === "time") return toTimeInput(raw);
      return raw === null || raw === undefined ? "" : String(raw);
    },
    [edits, record],
  );

  const formState = useMemo(() => {
    const state: Record<string, unknown> = {};
    for (const field of fields) state[field.key] = getFieldValue(field);
    return state;
  }, [fields, getFieldValue]);

  const rules = useMemo(() => MODULE_NOTE_RULES[module] ?? [], [module]);
  const requiredNotes = useMemo(() => requiredNoteFields(rules, formState), [rules, formState]);

  const noteHints = useMemo(() => {
    const hints: Record<string, string> = {};
    for (const rule of activeNotedRules(rules, formState)) {
      hints[rule.noteField] = rule.hint;
    }
    return hints;
  }, [rules, formState]);

  const missingRequired = useMemo(
    () =>
      fields.filter(
        (field) =>
          (field.required || requiredNotes.has(field.key)) && isBlank(getFieldValue(field)),
      ),
    [fields, getFieldValue, requiredNotes],
  );

  const missingKeys = useMemo(
    () => new Set(missingRequired.map((field) => field.key)),
    [missingRequired],
  );
  const requiredFields = useMemo(
    () => fields.filter((field) => field.required || requiredNotes.has(field.key)),
    [fields, requiredNotes],
  );
  const requiredDone = requiredFields.length - missingRequired.length;

  const downtimeTotal = useMemo(
    () =>
      fields
        .filter((field) => field.section === "downtime")
        .reduce((acc, field) => {
          const parsed = Number(formState[field.key]);
          return Number.isFinite(parsed) ? acc + parsed : acc;
        }, 0),
    [fields, formState],
  );

  const sections = useMemo(() => {
    const grouped = new Map<ModuleField["section"], ModuleField[]>();
    for (const field of fields) {
      const list = grouped.get(field.section) ?? [];
      list.push(field);
      grouped.set(field.section, list);
    }
    return SECTION_ORDER.filter((section) => grouped.has(section)).map((section) => ({
      section,
      fields: grouped.get(section)!,
    }));
  }, [fields]);

  function setValue(key: string, raw: string) {
    setEdits((prev) => ({ ...prev, [key]: raw }));
  }

  function submit() {
    if (missingRequired.length > 0) {
      setLocalError(
        `Kolom wajib belum diisi: ${missingRequired.map((field) => field.label).join(", ")}.`,
      );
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
        // Shift divalidasi `z.number()` di server meskipun dirender sebagai select.
        normalized[field.key] = isBlank(raw) ? null : Number(raw);
      } else if (field.kind === "select" || field.kind === "note" || field.nullable) {
        const text = String(raw ?? "").trim();
        normalized[field.key] = text === "" ? null : text;
      } else {
        normalized[field.key] = String(raw ?? "").trim();
      }
    }

    // Kirim seluruh set field agar aturan lintas-field di server tetap tervalidasi
    // meskipun pengguna menyimpan tanpa mengubah kolom tertentu.
    onSave(toPayload(module, normalized));
  }

  return {
    localError,
    sections,
    getFieldValue,
    setValue,
    noteHints,
    missingRequired,
    missingKeys,
    requiredFields,
    requiredDone,
    downtimeTotal,
    submit,
  };
}
