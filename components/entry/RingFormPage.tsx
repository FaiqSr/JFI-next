"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { getJobdescOptions, getMasterCatalog, postData } from "@/lib/client/api";
import { buildJobDescOptions, jobDescFallback, MATERIAL_TYPE, PRODUCT_RING, THICKNESS_RING } from "@/lib/client/config/options";
import type { Option } from "@/lib/client/config/options";
import { ringNotedHints, requiredNoteFields, activeNotedRules } from "@/lib/client/config/noted-hints";
import { useDraft } from "@/lib/client/hooks/use-draft";
import { isValidTime, toHHMM } from "@/lib/client/format/time";
import type { LhpArea, ProductionModule } from "@/lib/client/types";
import { FormCard } from "@/components/entry/FormCard";
import { Field } from "@/components/entry/Field";
import { NumberField } from "@/components/entry/NumberField";
import { SelectField } from "@/components/entry/SelectField";
import { ShiftSelector } from "@/components/entry/ShiftSelector";
import { TextAreaField } from "@/components/entry/TextAreaField";
import { TimeTracker } from "@/components/entry/TimeTracker";
import { ActionBar } from "@/components/entry/ActionBar";
import { SuccessBanner, ErrorBanner } from "@/components/entry/Banners";
import { PageHeader } from "@/components/entry/PageHeader";
import { confirmDialog } from "@/components/dashboard/ui/Dialog";

export type RingVariant = "ring-1" | "ring-2" | "ring-3";

const VARIANT_CONFIG: Record<RingVariant, {
  label: string;
  area: LhpArea;
  endpoint: ProductionModule;
  draftKey: string;
  classFirst: boolean;
  productFullWidth: boolean;
  materialNotedFullWidth: boolean;
}> = {
  "ring-1": { label: "Ring 1", area: "RING_1", endpoint: "ring-satu", draftKey: "jfi.entry.ring1.v5", classFirst: true, productFullWidth: true, materialNotedFullWidth: false },
  "ring-2": { label: "Ring 2", area: "RING_2", endpoint: "ring-dua", draftKey: "jfi.entry.ring2.v5", classFirst: false, productFullWidth: true, materialNotedFullWidth: false },
  "ring-3": { label: "Ring 3", area: "RING_3", endpoint: "ring-tiga", draftKey: "jfi.entry.ring3.v5", classFirst: false, productFullWidth: false, materialNotedFullWidth: true },
};

interface RingState extends Record<string, unknown> {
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

function initialState(): RingState {
  return {
    jobDescription: "", soNo: "", materialType: "", productName: "", size: "", class: "",
    thickness: "", notedJobdesc: "", notedSizeOdId: "", materialNoted: "",
    timeStart: "", timeEnd: "", timeNote: "",
    gantiOrderA: null, repairB: null, materialTungguC: null, operatorD: null,
    maintenanceE: null, checkingF: null, finishGoodFG: 0, shift: null,
  };
}

export function RingFormPage({ variant }: { variant: RingVariant }) {
  const config = VARIANT_CONFIG[variant];
  const router = useRouter();
  const { user } = useSession();
  const { state, update, reset } = useDraft<RingState>(config.draftKey, initialState());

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
    // Intentionally re-fetch only on variant change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.area]);

  // Size autocomplete follows the selected Job Description / machine.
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

  const sizeField = (
    <Field
      key="size"
      label="Size"
      value={state.size}
      onChange={(v) => update({ size: v })}
      required
      error={errors.size}
      suggestions={sizes}
      hint={sizes.length > 0 ? "Autocomplete dari master KODE" : undefined}
    />
  );
  const classField = (
    <Field
      key="class"
      label="Class"
      value={state.class}
      onChange={(v) => update({ class: v })}
      required
      error={errors.class}
    />
  );

  return (
    <div className="w-full">
      <PageHeader
        title={`Work Sheet — ${config.label}`}
        eyebrow={`Produksi · ${config.label}`}
        user={`${user?.full_name ?? ""} · ${user?.username ?? ""}`}
      />

      <div className="space-y-4">
        {success ? <SuccessBanner message={success} /> : null}
        {error ? <ErrorBanner message={error.message} details={error.details} /> : null}

        <FormCard
          step={1}
          eyebrow="Information"
          title="Information"
          hint="Identitas operator dan nomor SO yang dikerjakan."
        >
          <Field label="Operator Name" value={user?.full_name ?? ""} onChange={() => {}} readOnly />
          <Field
            label="SO Number"
            value={state.soNo}
            onChange={(v) => update({ soNo: v })}
            required
            error={errors.soNo}
          />
          <SelectField
            label="Job Description"
            value={state.jobDescription}
            options={jobDescOptions}
            onChange={(v) => update({ jobDescription: v })}
            required
            error={errors.jobDescription}
          />
          <TextAreaField
            label="Job Noted"
            value={state.notedJobdesc}
            onChange={(v) => update({ notedJobdesc: v })}
            required={requiredNotes.has("notedJobdesc")}
            error={errors.notedJobdesc}
            hint={hintFor("notedJobdesc")}
            fullWidth={false}
          />
        </FormCard>

        <FormCard
          step={2}
          eyebrow="Product"
          title="Product"
          hint="Spesifikasi produk: tipe material, ukuran, dan ketebalan."
        >
          <SelectField
            label="Product"
            value={state.productName}
            options={PRODUCT_RING}
            onChange={(v) => update({ productName: v })}
            required
            error={errors.productName}
            fullWidth={config.productFullWidth}
          />
          <SelectField
            label="Material Type"
            value={state.materialType}
            options={MATERIAL_TYPE}
            onChange={(v) => update({ materialType: v })}
            required
            error={errors.materialType}
          />
          {config.classFirst ? classField : sizeField}
          {config.classFirst ? sizeField : classField}
          <SelectField
            label="Thickness"
            value={state.thickness}
            options={THICKNESS_RING}
            onChange={(v) => update({ thickness: v })}
          />
          <TextAreaField
            label="Noted Size / OD / ID"
            value={state.notedSizeOdId}
            onChange={(v) => update({ notedSizeOdId: v })}
            required={requiredNotes.has("notedSizeOdId")}
            error={errors.notedSizeOdId}
            hint={hintFor("notedSizeOdId")}
            fullWidth={false}
          />
          <TextAreaField
            label="Material Noted"
            value={state.materialNoted}
            onChange={(v) => update({ materialNoted: v })}
            required={requiredNotes.has("materialNoted")}
            error={errors.materialNoted}
            hint={hintFor("materialNoted")}
            fullWidth={config.materialNotedFullWidth}
          />
        </FormCard>

        <FormCard
          step={3}
          eyebrow="Time & Activities"
          title="Time & Activities"
          hint="Waktu kerja, shift, dan breakdown non-produktif (menit)."
        >
          <TimeTracker
            timeStart={state.timeStart}
            timeEnd={state.timeEnd}
            onChangeStart={(v) => update({ timeStart: v })}
            onChangeEnd={(v) => update({ timeEnd: v })}
            startError={errors.timeStart}
            endError={errors.timeEnd}
          />
          <ShiftSelector value={state.shift} onChange={(v) => update({ shift: v || null })} required error={errors.shift} />
          <NumberField label="Ganti Order - A" value={state.gantiOrderA} onChange={(v) => update({ gantiOrderA: v })} unit="menit" />
          <NumberField label="Repair - B" value={state.repairB} onChange={(v) => update({ repairB: v })} unit="menit" />
          <NumberField label="Material Tunggu - C" value={state.materialTungguC} onChange={(v) => update({ materialTungguC: v })} unit="menit" />
          <NumberField label="Operator - D" value={state.operatorD} onChange={(v) => update({ operatorD: v })} unit="menit" />
          <NumberField label="Maintenance - E" value={state.maintenanceE} onChange={(v) => update({ maintenanceE: v })} unit="menit" />
          <NumberField label="Checking - F" value={state.checkingF} onChange={(v) => update({ checkingF: v })} unit="menit" />
          <TextAreaField
            label="Time Note"
            value={state.timeNote}
            onChange={(v) => update({ timeNote: v })}
            fullWidth
          />
        </FormCard>

        <FormCard step={4} eyebrow="Quantity" title="Quantity" hint="Jumlah barang jadi yang lolos.">
          <NumberField
            label="Finish Good"
            value={state.finishGoodFG}
            onChange={(v) => update({ finishGoodFG: v })}
            fullWidth
          />
        </FormCard>

        <ActionBar
          onBack={() => router.push("/entry")}
          onSave={handleSave}
          onClear={() => { void clearForm(); }}
          saving={saving}
        />
      </div>
    </div>
  );
}
