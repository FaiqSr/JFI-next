"use client";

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
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="col-span-1">
      <label className="field-label mb-1 block">{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="field-input" />
    </div>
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
      title={isEditing ? "Edit KODE" : "Tambah KODE"}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button type="button" onClick={onSubmit} disabled={saving} className="btn btn-primary btn-primary-size">
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      {formError ? (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <TextField label="KODE *" value={form.kode} onChange={(kode) => onChange({ kode })} />
        <TextField label="Nama MC *" value={form.namaMc} onChange={(namaMc) => onChange({ namaMc })} />
        <TextField label="Size Norm" value={form.sizeNorm} onChange={(sizeNorm) => onChange({ sizeNorm })} />
        <TextField label="Proses" value={form.proses} onChange={(proses) => onChange({ proses })} />
        <TextField label="Size" value={form.size} onChange={(size) => onChange({ size })} />
        <TextField label="Class" value={form.className} onChange={(className) => onChange({ className })} />
        <TextField label="Standard Time (ST)" value={form.st} onChange={(st) => onChange({ st })} />
      </div>
      <p className="mt-3 text-[11px] text-zinc-400">Area: {area}. Area tidak dapat diubah saat edit.</p>
    </Modal>
  );
}
