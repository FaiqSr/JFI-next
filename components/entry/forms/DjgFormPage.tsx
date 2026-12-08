"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { postData } from "@/lib/client/api";
import { buildJobDescOptions, DJG_FILLER, DJG_JOB_DESC_FALLBACK, DJG_MATERIAL_METAL, DJG_PRODUCT_TYPE, DJG_THICKNESS } from "@/lib/client/config/options";
import { activeNotedRules, djgNotedHints, requiredNoteFields } from "@/lib/client/config/noted-hints";
import { useDraft } from "@/lib/client/hooks/use-draft";
import { isValidTime, toHHMM } from "@/lib/client/format/time";
import { FormCard } from "@/components/entry/layout/FormCard";
import { Field } from "@/components/entry/fields/Field";
import { NumberField } from "@/components/entry/fields/NumberField";
import { SelectField } from "@/components/entry/fields/SelectField";
import { TextAreaField } from "@/components/entry/fields/TextAreaField";
import { TimeTracker } from "@/components/entry/fields/TimeTracker";
import { ActionBar } from "@/components/entry/layout/ActionBar";
import { ErrorBanner, SuccessBanner } from "@/components/entry/layout/Banners";
import { PageHeader } from "@/components/entry/layout/PageHeader";
import { confirmDialog } from "@/components/dashboard/ui/Dialog";

interface DjgState extends Record<string, unknown> {
  productName: string;
  soNo: string;
  jobDescription: string;
  typeProduct: string;
  innerDiameter: string;
  outerDiameter: string;
  thickness: string;
  timeStart: string;
  timeEnd: string;
  timeNote: string;
  fg: number | null;
  rework: number | null;
  metal: string;
  filler: string;
  notedJobdesc: string;
  notedSizeOdId: string;
  materialNoted: string;
}

function initialState(): DjgState {
  return {
    productName: "", soNo: "", jobDescription: "", typeProduct: "",
    innerDiameter: "", outerDiameter: "", thickness: "",
    timeStart: "", timeEnd: "", timeNote: "",
    fg: 0, rework: null, metal: "", filler: "",
    notedJobdesc: "", notedSizeOdId: "", materialNoted: "",
  };
}

/** Double Jacket Gasket form — NO shift, no class/size, no stop A–F. */
export function DjgFormPage() {
  const router = useRouter();
  const { user } = useSession();
  const { state, update, reset } = useDraft<DjgState>("jfi.entry.djg.v2", initialState());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; details?: string } | null>(null);

  const jobDescOptions = useMemo(
    () => buildJobDescOptions(DJG_JOB_DESC_FALLBACK, DJG_JOB_DESC_FALLBACK),
    [],
  );
  const requiredNotes = useMemo(() => requiredNoteFields(djgNotedHints, state), [state]);
  const hints = useMemo(() => activeNotedRules(djgNotedHints, state), [state]);
  const hintFor = (noteField: string) => hints.find((h) => h.noteField === noteField)?.hint;

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!state.productName.trim()) next.productName = "Product Name wajib diisi.";
    if (!state.soNo.trim()) next.soNo = "SO Number wajib diisi.";
    if (!state.jobDescription) next.jobDescription = "Job Description wajib dipilih.";
    if (!state.typeProduct) next.typeProduct = "Type Product wajib dipilih.";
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
      productName: state.productName.trim(),
      soNo: state.soNo.trim(),
      jobDescription: state.jobDescription,
      typeProduct: state.typeProduct,
      innerDiameter: state.innerDiameter.trim() || null,
      outerDiameter: state.outerDiameter.trim() || null,
      thickness: state.thickness || null,
      timeStart: toHHMM(state.timeStart),
      timeEnd: toHHMM(state.timeEnd),
      fg: state.fg,
      rework: state.rework,
      metal: state.metal || null,
      filler: state.filler || null,
      notedJobdesc: state.notedJobdesc.trim() || null,
      notedSizeOdId: state.notedSizeOdId.trim() || null,
      materialNoted: state.materialNoted.trim() || null,
      timeNote: state.timeNote.trim() || null,
    };
  }

  async function handleSave() {
    setSuccess(null);
    setError(null);
    if (!validate()) return;
    setSaving(true);
    const result = await postData("djg", buildPayload());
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
        title="Work Sheet — Double Jacket Gasket"
        eyebrow="Produksi · Double Jacket Gasket"
        user={`${user?.full_name ?? ""} · ${user?.username ?? ""}`}
      />
      <div className="space-y-4">
        {success ? <SuccessBanner message={success} /> : null}
        {error ? <ErrorBanner message={error.message} details={error.details} /> : null}

        <FormCard
          step={1}
          eyebrow="Information"
          title="Information"
          hint="Identitas operator, nomor SO, dan nama produk."
        >
          <Field label="Operator Name" value={user?.full_name ?? ""} onChange={() => {}} readOnly />
          <Field label="SO Number" value={state.soNo} onChange={(v) => update({ soNo: v })} required error={errors.soNo} />
          <Field label="Product Name" value={state.productName} onChange={(v) => update({ productName: v })} required error={errors.productName} fullWidth />
          <SelectField label="Job Description" value={state.jobDescription} options={jobDescOptions} onChange={(v) => update({ jobDescription: v })} required error={errors.jobDescription} />
          <TextAreaField label="Job Noted" value={state.notedJobdesc} onChange={(v) => update({ notedJobdesc: v })} required={requiredNotes.has("notedJobdesc")} error={errors.notedJobdesc} hint={hintFor("notedJobdesc")} fullWidth={false} />
        </FormCard>

        <FormCard
          step={2}
          eyebrow="Size"
          title="Size"
          hint="Dimensi gasket: ID/OD, type product, dan ketebalan."
        >
          <Field label="ID" value={state.innerDiameter} onChange={(v) => update({ innerDiameter: v })} />
          <Field label="OD" value={state.outerDiameter} onChange={(v) => update({ outerDiameter: v })} />
          <SelectField label="Product Type" value={state.typeProduct} options={DJG_PRODUCT_TYPE} onChange={(v) => update({ typeProduct: v })} required error={errors.typeProduct} />
          <SelectField label="Thickness" value={state.thickness} options={DJG_THICKNESS} onChange={(v) => update({ thickness: v })} />
          <TextAreaField label="Noted Size / OD / ID" value={state.notedSizeOdId} onChange={(v) => update({ notedSizeOdId: v })} required={requiredNotes.has("notedSizeOdId")} error={errors.notedSizeOdId} hint={hintFor("notedSizeOdId")} fullWidth />
        </FormCard>

        <FormCard
          step={3}
          eyebrow="Material"
          title="Material"
          hint="Material metal dan filler gasket."
        >
          <SelectField label="METAL" value={state.metal} options={DJG_MATERIAL_METAL} onChange={(v) => update({ metal: v })} />
          <SelectField label="FILLER" value={state.filler} options={DJG_FILLER} onChange={(v) => update({ filler: v })} />
          <TextAreaField label="Material Noted" value={state.materialNoted} onChange={(v) => update({ materialNoted: v })} required={requiredNotes.has("materialNoted")} error={errors.materialNoted} hint={hintFor("materialNoted")} fullWidth />
        </FormCard>

        <FormCard
          step={4}
          eyebrow="Time & Activities"
          title="Time & Activities"
          hint="Catat jam mulai dan jam selesai pengerjaan."
        >
          <TimeTracker
            timeStart={state.timeStart}
            timeEnd={state.timeEnd}
            onChangeStart={(v) => update({ timeStart: v })}
            onChangeEnd={(v) => update({ timeEnd: v })}
            startError={errors.timeStart}
            endError={errors.timeEnd}
          />
          <TextAreaField label="Time Note" value={state.timeNote} onChange={(v) => update({ timeNote: v })} fullWidth />
        </FormCard>

        <FormCard step={5} eyebrow="Quantity" title="Quantity" hint="Jumlah barang jadi dan rework.">
          <NumberField label="Finish Good" value={state.fg} onChange={(v) => update({ fg: v })} />
          <NumberField label="Rework" value={state.rework} onChange={(v) => update({ rework: v })} />
        </FormCard>

        <ActionBar onBack={() => router.push("/entry")} onSave={handleSave} onClear={() => { void clearForm(); }} saving={saving} />
      </div>
    </div>
  );
}
