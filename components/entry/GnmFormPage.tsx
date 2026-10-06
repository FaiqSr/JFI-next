"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/session";
import { postData } from "@/lib/client/api";
import { buildJobDescOptions, GNM_JOB_DESC, GNM_TYPE1, GNM_TYPE2, THICKNESS_OPTIONS } from "@/lib/client/options";
import { activeNotedRules, gnmNotedHints, requiredNoteFields } from "@/lib/client/noted-hints";
import { useDraft } from "@/lib/client/use-draft";
import { isValidTime, toHHMM } from "@/lib/client/time";
import { FormCard } from "@/components/entry/FormCard";
import { Field } from "@/components/entry/Field";
import { NumberField } from "@/components/entry/NumberField";
import { SelectField } from "@/components/entry/SelectField";
import { ShiftSelector } from "@/components/entry/ShiftSelector";
import { TextAreaField } from "@/components/entry/TextAreaField";
import { TimeTracker } from "@/components/entry/TimeTracker";
import { ActionBar } from "@/components/entry/ActionBar";
import { ErrorBanner, SuccessBanner } from "@/components/entry/Banners";
import { PageHeader } from "@/components/entry/PageHeader";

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

/** Gasket Non Metal form â€” Type 1 / Type 2 / Thickness. */
export function GnmFormPage() {
  const router = useRouter();
  const { user } = useSession();
  const { state, update, reset } = useDraft<GnmState>("jfi.entry.gnm.v1", initialState());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; details?: string } | null>(null);

  const jobDescOptions = useMemo(() => buildJobDescOptions(GNM_JOB_DESC, GNM_JOB_DESC), []);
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

  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader title="Work Sheet â€” Gasket Non Metal" subtitle={`${user?.full_name ?? ""} آ· ${user?.username ?? ""}`} />
      <div className="space-y-4">
        {success ? <SuccessBanner message={success} /> : null}
        {error ? <ErrorBanner message={error.message} details={error.details} /> : null}

        <FormCard title="Identitas & Produk">
          <Field label="Operator Name" value={user?.full_name ?? ""} onChange={() => {}} readOnly />
          <Field label="SO Number" value={state.soNo} onChange={(v) => update({ soNo: v })} required error={errors.soNo} />
          <SelectField label="Job Description" value={state.jobDescription} options={jobDescOptions} onChange={(v) => update({ jobDescription: v })} required error={errors.jobDescription} />
          <TextAreaField label="Noted Jobdesc" value={state.notedJobdesc} onChange={(v) => update({ notedJobdesc: v })} required={requiredNotes.has("notedJobdesc")} error={errors.notedJobdesc} hint={hintFor("notedJobdesc")} fullWidth={false} />
          <Field label="Size" value={state.size} onChange={(v) => update({ size: v })} required error={errors.size} />
          <Field label="Class" value={state.class} onChange={(v) => update({ class: v })} required error={errors.class} />
          <SelectField label="Type 1" value={state.type1} options={GNM_TYPE1} onChange={(v) => update({ type1: v })} />
          <SelectField label="Type 2" value={state.type2} options={GNM_TYPE2} onChange={(v) => update({ type2: v })} />
          <SelectField label="Thickness" value={state.thickness} options={THICKNESS_OPTIONS} onChange={(v) => update({ thickness: v })} />
          <TextAreaField label="Noted Size / OD / ID" value={state.notedSizeOdId} onChange={(v) => update({ notedSizeOdId: v })} required={requiredNotes.has("notedSizeOdId")} error={errors.notedSizeOdId} hint={hintFor("notedSizeOdId")} />
          <TextAreaField label="Material Noted" value={state.materialNoted} onChange={(v) => update({ materialNoted: v })} />
        </FormCard>

        <FormCard title="Waktu & Shift">
          <TimeTracker
            timeStart={state.timeStart}
            timeEnd={state.timeEnd}
            onChangeStart={(v) => update({ timeStart: v })}
            onChangeEnd={(v) => update({ timeEnd: v })}
            startError={errors.timeStart}
            endError={errors.timeEnd}
          />
          <ShiftSelector value={state.shift} onChange={(v) => update({ shift: v || null })} required error={errors.shift} />
          <TextAreaField label="Keterangan Waktu" value={state.timeNote} onChange={(v) => update({ timeNote: v })} />
        </FormCard>

        <FormCard title="Breakdown Non-Produktif (menit)">
          <NumberField label="A â€” Ganti Order" value={state.gantiOrderA} onChange={(v) => update({ gantiOrderA: v })} />
          <NumberField label="B â€” Repair" value={state.repairB} onChange={(v) => update({ repairB: v })} />
          <NumberField label="C â€” Material Tunggu" value={state.materialTungguC} onChange={(v) => update({ materialTungguC: v })} />
          <NumberField label="D â€” Operator" value={state.operatorD} onChange={(v) => update({ operatorD: v })} />
          <NumberField label="E â€” Maintenance" value={state.maintenanceE} onChange={(v) => update({ maintenanceE: v })} />
          <NumberField label="F â€” Checking" value={state.checkingF} onChange={(v) => update({ checkingF: v })} />
          <NumberField label="Finish Good (FG)" value={state.finishGoodFG} onChange={(v) => update({ finishGoodFG: v })} fullWidth unit="pcs" />
        </FormCard>

        <ActionBar onBack={() => router.push("/entry")} onSave={handleSave} onClear={() => { if (window.confirm("Hapus semua isian form ini?")) { reset(); setErrors({}); } }} saving={saving} />
      </div>
    </div>
  );
}
