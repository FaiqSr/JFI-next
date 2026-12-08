"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { postData } from "@/lib/client/api";
import { buildJobDescOptions, GNM_JOB_DESC_FALLBACK, GNM_THICKNESS, GNM_TYPE_1, GNM_TYPE_2 } from "@/lib/client/config/options";
import { activeNotedRules, gnmNotedHints, requiredNoteFields } from "@/lib/client/config/noted-hints";
import { useDraft } from "@/lib/client/hooks/use-draft";
import { isValidTime, toHHMM } from "@/lib/client/format/time";
import { FormCard } from "@/components/entry/layout/FormCard";
import { Field } from "@/components/entry/fields/Field";
import { NumberField } from "@/components/entry/fields/NumberField";
import { SelectField } from "@/components/entry/fields/SelectField";
import { ShiftSelector } from "@/components/entry/fields/ShiftSelector";
import { TextAreaField } from "@/components/entry/fields/TextAreaField";
import { TimeTracker } from "@/components/entry/fields/TimeTracker";
import { ActionBar } from "@/components/entry/layout/ActionBar";
import { ErrorBanner, SuccessBanner } from "@/components/entry/layout/Banners";
import { PageHeader } from "@/components/entry/layout/PageHeader";
import { confirmDialog } from "@/components/dashboard/ui/Dialog";

interface GnmState extends Record<string, unknown> {
  soNo: string;
  jobDescription: string;
  size: string;
  class: string;
  type1: string;
  type2: string;
  thickness: string;
  materialNoted: string;
  notedJobdesc: string;
  notedSizeOdId: string;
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

function initialState(): GnmState {
  return {
    soNo: "", jobDescription: "", size: "", class: "",
    type1: "", type2: "", thickness: "", materialNoted: "",
    notedJobdesc: "", notedSizeOdId: "",
    timeStart: "", timeEnd: "", timeNote: "",
    gantiOrderA: null, repairB: null, materialTungguC: null, operatorD: null,
    maintenanceE: null, checkingF: null, finishGoodFG: 0, shift: null,
  };
}

/** Gasket Non Metal form” Type 1 / Type 2 / Thickness. */
export function GnmFormPage() {
  const router = useRouter();
  const { user } = useSession();
  const { state, update, reset } = useDraft<GnmState>("jfi.entry.gnm.v1", initialState());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; details?: string } | null>(null);

  const jobDescOptions = useMemo(() => buildJobDescOptions(GNM_JOB_DESC_FALLBACK, GNM_JOB_DESC_FALLBACK), []);
  const requiredNotes = useMemo(() => requiredNoteFields(gnmNotedHints, state), [state]);
  const hints = useMemo(() => activeNotedRules(gnmNotedHints, state), [state]);
  const hintFor = (noteField: string) => hints.find((h) => h.noteField === noteField)?.hint;

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!state.soNo.trim()) next.soNo = "SO Number wajib diisi.";
    if (!state.jobDescription) next.jobDescription = "Job Description wajib dipilih.";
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
      soNo: state.soNo.trim(),
      jobDescription: state.jobDescription,
      size: state.size.trim(),
      class: state.class.trim(),
      type1: state.type1 || null,
      type2: state.type2 || null,
      thickness: state.thickness || null,
      materialNoted: state.materialNoted.trim() || null,
      notedJobdesc: state.notedJobdesc.trim() || null,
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
    const result = await postData("gnm", buildPayload());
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

  return (
    <div className="w-full">
      <PageHeader
        title="Work Sheet — Gasket Non Metal"
        eyebrow="Produksi · Gasket Non Metal"
        user={`${user?.full_name ?? ""} · ${user?.username ?? ""}`}
      />
      <div className="space-y-4">
        {success ? <SuccessBanner message={success} /> : null}
        {error ? <ErrorBanner message={error.message} details={error.details} /> : null}

        <FormCard
          step={1}
          eyebrow="Information"
          title="Information"
          hint="Identitas operator, nomor SO, dan job description."
        >
          <Field label="Operator Name" value={user?.full_name ?? ""} onChange={() => {}} readOnly />
          <Field label="SO Number" value={state.soNo} onChange={(v) => update({ soNo: v })} required error={errors.soNo} />
          <SelectField label="Job Description" value={state.jobDescription} options={jobDescOptions} onChange={(v) => update({ jobDescription: v })} required error={errors.jobDescription} />
          <TextAreaField label="Job Noted" value={state.notedJobdesc} onChange={(v) => update({ notedJobdesc: v })} required={requiredNotes.has("notedJobdesc")} error={errors.notedJobdesc} hint={hintFor("notedJobdesc")} fullWidth={false} />
        </FormCard>

        <FormCard
          step={2}
          eyebrow="Product"
          title="Product"
          hint="Ukuran, class, tipe, dan ketebalan gasket non-metal."
        >
          <Field label="Size" value={state.size} onChange={(v) => update({ size: v })} required error={errors.size} />
          <Field label="Class" value={state.class} onChange={(v) => update({ class: v })} required error={errors.class} />
          <SelectField label="Type 1" value={state.type1} options={GNM_TYPE_1} onChange={(v) => update({ type1: v })} />
          <SelectField label="Type 2" value={state.type2} options={GNM_TYPE_2} onChange={(v) => update({ type2: v })} />
          <SelectField label="Thickness" value={state.thickness} options={GNM_THICKNESS} onChange={(v) => update({ thickness: v })} />
          <TextAreaField label="Noted" value={state.notedSizeOdId} onChange={(v) => update({ notedSizeOdId: v })} required={requiredNotes.has("notedSizeOdId")} error={errors.notedSizeOdId} hint={hintFor("notedSizeOdId")} fullWidth />
        </FormCard>

        <FormCard
          step={3}
          eyebrow="Material"
          title="Material"
          hint="Catatan material gasket non-metal."
        >
          <TextAreaField label="Material Noted" value={state.materialNoted} onChange={(v) => update({ materialNoted: v })} fullWidth />
        </FormCard>

        <FormCard
          step={4}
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
          <TextAreaField label="Time Note" value={state.timeNote} onChange={(v) => update({ timeNote: v })} fullWidth />
        </FormCard>

        <FormCard step={5} eyebrow="Quantity" title="Quantity" hint="Jumlah barang jadi yang lolos.">
          <NumberField label="Finish Good" value={state.finishGoodFG} onChange={(v) => update({ finishGoodFG: v })} fullWidth />
        </FormCard>

        <ActionBar onBack={() => router.push("/entry")} onSave={handleSave} onClear={() => { void clearForm(); }} saving={saving} />
      </div>
    </div>
  );
}
