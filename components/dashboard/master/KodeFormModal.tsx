"use client";

import { AREA_LABELS } from "@/lib/client/config/areas";
import type { LhpArea } from "@/lib/client/types";
import { Modal } from "@/components/dashboard/ui/Dialog";

export interface KodeFormState {
  kode: string;
  sizeNorm: string;
  proses: string;
  namaMc: string;
  size: string;
  className: string;
  st: string;
}

export const EMPTY_KODE_FORM: KodeFormState = {
  kode: "",
  sizeNorm: "",
  proses: "",
  namaMc: "",
  size: "",
  className: "",
  st: "",
};

function TextField({
  label,
  required = false,
  mono = false,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  required?: boolean;
  mono?: boolean;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {required ? <span className="ml-0.5 text-red-500">*</span> : null}
      </span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`field-input ${mono ? "font-mono tabular-nums" : ""}`}
      />
    </label>
  );
}

export function KodeFormModal({
  open,
  isEditing,
  area,
  form,
  formError,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  open: boolean;
  isEditing: boolean;
  area: LhpArea;
  form: KodeFormState;
  formError: string | null;
  saving: boolean;
  onChange: (patch: Partial<KodeFormState>) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <Modal
      open={open}
      title={isEditing ? "Edit kode LHP" : "Tambah kode LHP"}
      subtitle={`Master padanan mesin dan standard time · ${AREA_LABELS[area]}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={saving}
            className="btn btn-primary btn-default"
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      {formError ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {formError}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="KODE" required mono value={form.kode} onChange={(kode) => onChange({ kode })} />
        <TextField label="Nama MC" required value={form.namaMc} onChange={(namaMc) => onChange({ namaMc })} />
        <TextField label="Size" value={form.size} onChange={(size) => onChange({ size })} />
        <TextField label="Size norm" value={form.sizeNorm} onChange={(sizeNorm) => onChange({ sizeNorm })} />
        <TextField label="Proses" value={form.proses} onChange={(proses) => onChange({ proses })} />
        <TextField label="Class" value={form.className} onChange={(className) => onChange({ className })} />
        <TextField
          label="Standard time (ST)"
          mono
          placeholder="0.000"
          value={form.st}
          onChange={(st) => onChange({ st })}
        />
        <label className="field">
          <span className="field-label">Area</span>
          <input value={AREA_LABELS[area]} disabled readOnly className="field-input" />
        </label>
      </div>
    </Modal>
  );
}
