"use client";

import { MATERIAL_TYPE, PRODUCT_RING, THICKNESS_RING } from "@/lib/client/config/options";
import { FormCard } from "@/components/entry/layout/FormCard";
import { PageHeader } from "@/components/entry/layout/PageHeader";
import { ActionBar } from "@/components/entry/layout/ActionBar";
import { ErrorBanner, SuccessBanner } from "@/components/entry/layout/Banners";
import { Field } from "@/components/entry/fields/Field";
import { NumberField } from "@/components/entry/fields/NumberField";
import { SelectField } from "@/components/entry/fields/SelectField";
import { ShiftSelector } from "@/components/entry/fields/ShiftSelector";
import { TextAreaField } from "@/components/entry/fields/TextAreaField";
import { TimeTracker } from "@/components/entry/fields/TimeTracker";
import { useRingForm, type RingVariant } from "./useRingForm";

export function RingFormPage({ variant }: { variant: RingVariant }) {
  const form = useRingForm(variant);
  const { config, user, state, update, errors, requiredNotes, hintFor } = form;

  const sizeField = (
    <Field
      key="size"
      label="Size"
      value={state.size}
      onChange={(value) => update({ size: value })}
      required
      error={errors.size}
      suggestions={form.sizes}
      hint={form.sizes.length > 0 ? "Autocomplete dari master KODE" : undefined}
    />
  );

  const classField = (
    <Field
      key="class"
      label="Class"
      value={state.class}
      onChange={(value) => update({ class: value })}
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
        {form.success ? <SuccessBanner message={form.success} /> : null}
        {form.error ? <ErrorBanner message={form.error.message} details={form.error.details} /> : null}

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
            onChange={(value) => update({ soNo: value })}
            required
            error={errors.soNo}
          />
          <SelectField
            label="Job Description"
            value={state.jobDescription}
            options={form.jobDescOptions}
            onChange={(value) => update({ jobDescription: value })}
            required
            error={errors.jobDescription}
          />
          <TextAreaField
            label="Job Noted"
            value={state.notedJobdesc}
            onChange={(value) => update({ notedJobdesc: value })}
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
            onChange={(value) => update({ productName: value })}
            required
            error={errors.productName}
            fullWidth={config.productFullWidth}
          />
          <SelectField
            label="Material Type"
            value={state.materialType}
            options={MATERIAL_TYPE}
            onChange={(value) => update({ materialType: value })}
            required
            error={errors.materialType}
          />
          {config.classFirst ? classField : sizeField}
          {config.classFirst ? sizeField : classField}
          <SelectField
            label="Thickness"
            value={state.thickness}
            options={THICKNESS_RING}
            onChange={(value) => update({ thickness: value })}
          />
          <TextAreaField
            label="Noted Size / OD / ID"
            value={state.notedSizeOdId}
            onChange={(value) => update({ notedSizeOdId: value })}
            required={requiredNotes.has("notedSizeOdId")}
            error={errors.notedSizeOdId}
            hint={hintFor("notedSizeOdId")}
            fullWidth={false}
          />
          <TextAreaField
            label="Material Noted"
            value={state.materialNoted}
            onChange={(value) => update({ materialNoted: value })}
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
            onChangeStart={(value) => update({ timeStart: value })}
            onChangeEnd={(value) => update({ timeEnd: value })}
            startError={errors.timeStart}
            endError={errors.timeEnd}
          />
          <ShiftSelector
            value={state.shift}
            onChange={(value) => update({ shift: value || null })}
            required
            error={errors.shift}
          />
          <NumberField
            label="Ganti Order - A"
            value={state.gantiOrderA}
            onChange={(value) => update({ gantiOrderA: value })}
            unit="menit"
          />
          <NumberField
            label="Repair - B"
            value={state.repairB}
            onChange={(value) => update({ repairB: value })}
            unit="menit"
          />
          <NumberField
            label="Material Tunggu - C"
            value={state.materialTungguC}
            onChange={(value) => update({ materialTungguC: value })}
            unit="menit"
          />
          <NumberField
            label="Operator - D"
            value={state.operatorD}
            onChange={(value) => update({ operatorD: value })}
            unit="menit"
          />
          <NumberField
            label="Maintenance - E"
            value={state.maintenanceE}
            onChange={(value) => update({ maintenanceE: value })}
            unit="menit"
          />
          <NumberField
            label="Checking - F"
            value={state.checkingF}
            onChange={(value) => update({ checkingF: value })}
            unit="menit"
          />
          <TextAreaField
            label="Time Note"
            value={state.timeNote}
            onChange={(value) => update({ timeNote: value })}
            fullWidth
          />
        </FormCard>

        <FormCard step={4} eyebrow="Quantity" title="Quantity" hint="Jumlah barang jadi yang lolos.">
          <NumberField
            label="Finish Good"
            value={state.finishGoodFG}
            onChange={(value) => update({ finishGoodFG: value })}
            fullWidth
          />
        </FormCard>

        <ActionBar
          onBack={() => form.router.push("/entry")}
          onSave={form.handleSave}
          onClear={() => {
            void form.clearForm();
          }}
          saving={form.saving}
        />
      </div>
    </div>
  );
}
