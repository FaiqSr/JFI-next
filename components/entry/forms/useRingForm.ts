"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { getJobdescOptions, getMasterCatalog, postData } from "@/lib/client/api";
import { buildJobDescOptions, jobDescFallback, type Option } from "@/lib/client/config/options";
import { activeNotedRules, requiredNoteFields, ringNotedHints } from "@/lib/client/config/noted-hints";
import { useDraft } from "@/lib/client/hooks/use-draft";
import { isValidTime, toHHMM } from "@/lib/client/format/time";
import type { LhpArea, ProductionModule } from "@/lib/client/types";
import { confirmDialog } from "@/components/dashboard/ui/Dialog";

export type RingVariant = "ring-1" | "ring-2" | "ring-3";

export interface RingVariantConfig {
  label: string;
  area: LhpArea;
  endpoint: ProductionModule;
  draftKey: string;
  classFirst: boolean;
  productFullWidth: boolean;
  materialNotedFullWidth: boolean;
}

export const RING_VARIANT_CONFIG: Record<RingVariant, RingVariantConfig> = {
  "ring-1": {
    label: "Ring 1",
    area: "RING_1",
    endpoint: "ring-satu",
    draftKey: "jfi.entry.ring1.v5",
    classFirst: true,
    productFullWidth: true,
    materialNotedFullWidth: false,
  },
  "ring-2": {
    label: "Ring 2",
    area: "RING_2",
    endpoint: "ring-dua",
    draftKey: "jfi.entry.ring2.v5",
    classFirst: false,
    productFullWidth: true,
    materialNotedFullWidth: false,
  },
  "ring-3": {
    label: "Ring 3",
    area: "RING_3",
    endpoint: "ring-tiga",
    draftKey: "jfi.entry.ring3.v5",
    classFirst: false,
    productFullWidth: false,
    materialNotedFullWidth: true,
  },
};

export interface RingFormState extends Record<string, unknown> {
  jobDescription: string;
  soNo: string;
  materialType: string;
  productName: string;
  size: string;
  class: string;
  thickness: string;
  notedJobdesc: string;
  notedSizeOdId: string;
  materialNoted: string;
  timeStart: string;
  timeEnd: string;
  timeNote: string;
  gantiOrderA: number | null;
  repairB: number | null;
  materialTungguC: number | null;
  operatorD: number | null;
  maintenanceE: number | null;
  checkingF: number | null;
  finishGoodFG: number | null;
  shift: string | null;
}

function initialRingState(): RingFormState {
  return {
    jobDescription: "",
    soNo: "",
    materialType: "",
    productName: "",
    size: "",
    class: "",
    thickness: "",
    notedJobdesc: "",
    notedSizeOdId: "",
    materialNoted: "",
    timeStart: "",
    timeEnd: "",
    timeNote: "",
    gantiOrderA: null,
    repairB: null,
    materialTungguC: null,
    operatorD: null,
    maintenanceE: null,
    checkingF: null,
    finishGoodFG: 0,
    shift: null,
  };
}

/** Mengelola draft, opsi master, validasi, dan pengiriman form produksi Ring 1–3. */
export function useRingForm(variant: RingVariant) {
  const config = RING_VARIANT_CONFIG[variant];
  const router = useRouter();
  const { user } = useSession();
  const { state, update, reset } = useDraft<RingFormState>(config.draftKey, initialRingState());

  const [jobDescOptions, setJobDescOptions] = useState<Option[]>(() =>
    buildJobDescOptions(null, jobDescFallback(config.area)),
  );
  const [sizes, setSizes] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; details?: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [list, catalog] = await Promise.all([
        getJobdescOptions(config.area),
        getMasterCatalog(config.area),
      ]);
      if (cancelled) return;
      setJobDescOptions(buildJobDescOptions(list, jobDescFallback(config.area)));
      if (catalog) {
        const machine = catalog.machines.find((m) => m.namaMc === state.jobDescription);
        setSizes(machine?.sizes ?? []);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Sengaja hanya mengambil ulang saat varian area berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.area]);

  useEffect(() => {
    if (!state.jobDescription) return;
    let cancelled = false;
    (async () => {
      const catalog = await getMasterCatalog(config.area);
      if (cancelled || !catalog) return;
      const machine = catalog.machines.find((m) => m.namaMc === state.jobDescription);
      setSizes(machine?.sizes ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [state.jobDescription, config.area]);

  const requiredNotes = useMemo(() => requiredNoteFields(ringNotedHints, state), [state]);
  const hints = useMemo(() => activeNotedRules(ringNotedHints, state), [state]);
  const hintFor = (noteField: string) => hints.find((h) => h.noteField === noteField)?.hint;

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!state.jobDescription) next.jobDescription = "Job Description wajib dipilih.";
    if (!state.soNo.trim()) next.soNo = "SO Number wajib diisi.";
    if (!state.materialType) next.materialType = "Material Type wajib dipilih.";
    if (!state.productName) next.productName = "Product wajib dipilih.";
    if (!state.size.trim()) next.size = "Size wajib diisi.";
    if (!state.class.trim()) next.class = "Class wajib diisi.";
    if (!state.shift) next.shift = "Shift wajib dipilih (Shift 1 atau Shift 2).";
    if (!isValidTime(state.timeStart)) next.timeStart = "Waktu mulai wajib (HH:MM).";
    if (!isValidTime(state.timeEnd)) next.timeEnd = "Waktu selesai wajib (HH:MM).";
    for (const noteField of requiredNotes) {
      if (!String(state[noteField] ?? "").trim()) {
        next[noteField] = hintFor(noteField) ?? "Catatan wajib diisi.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function buildPayload() {
    return {
      jobDescription: state.jobDescription,
      notedJobdesc: state.notedJobdesc.trim() || null,
      materialNoted: state.materialNoted.trim() || null,
      soNo: state.soNo.trim(),
      materialType: state.materialType,
      productName: state.productName,
      size: state.size.trim(),
      class: state.class.trim(),
      thickness: state.thickness || null,
      notedSizeOdId: state.notedSizeOdId.trim() || null,
      timeStart: toHHMM(state.timeStart),
      timeEnd: toHHMM(state.timeEnd),
      gantiOrderA: state.gantiOrderA,
      repairB: state.repairB,
      materialTungguC: state.materialTungguC,
      operatorD: state.operatorD,
      maintenanceE: state.maintenanceE,
      checkingF: state.checkingF,
      finishGoodFG: state.finishGoodFG,
      shift: state.shift ? Number(state.shift) : null,
      timeNote: state.timeNote.trim() || null,
    };
  }

  async function handleSave() {
    setSuccess(null);
    setError(null);
    if (!validate()) return;

    setSaving(true);
    const result = await postData(config.endpoint, buildPayload());
    setSaving(false);

    if (result.ok) {
      reset();
      setErrors({});
      setSuccess(result.message);
    } else {
      setError({ message: result.error, details: result.details });
      if (result.unauthorized) router.replace("/login");
    }
  }

  async function clearForm() {
    const ok = await confirmDialog({
      title: "Hapus isian form?",
      message: "Semua isian pada form ini akan dihapus dan tidak bisa dikembalikan.",
      confirmLabel: "Hapus",
      cancelLabel: "Batal",
      danger: true,
    });
    if (ok) {
      reset();
      setErrors({});
    }
  }

  return {
    config,
    user,
    router,
    state,
    update,
    jobDescOptions,
    sizes,
    errors,
    saving,
    success,
    error,
    requiredNotes,
    hintFor,
    handleSave,
    clearForm,
  };
}
