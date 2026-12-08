"use client";

import type { MesinAliasRow } from "@/lib/client/types";
import { Modal } from "@/components/dashboard/ui/Dialog";

export interface MesinAliasFormState {
  jobdesc: string;
  namaMc: string;
}

export function MesinAliasFormModal({
  open,
  isEditing,
  form,
  namaMcOptions,
  formError,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  open: boolean;
  isEditing: boolean;
  form: MesinAliasFormState;
  namaMcOptions: string[];
  formError: string | null;
  saving: boolean;
  onChange: (patch: Partial<MesinAliasFormState>) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Job Desc" : "Tambah Job Desc"}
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
      <div className="space-y-3">
        <div>
          <label className="field-label mb-1 block">Job Description *</label>
          <input
            value={form.jobdesc}
            onChange={(e) => onChange({ jobdesc: e.target.value })}
            className="field-input"
          />
        </div>
        <div>
          <label className="field-label mb-1 block">Nama MC</label>
          <select
            value={form.namaMc}
            onChange={(e) => onChange({ namaMc: e.target.value })}
            className="field-input"
          >
            <option value="">— Draft (tanpa mesin) —</option>
            {namaMcOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-zinc-400">Kosongkan untuk menyimpan sebagai draft.</p>
        </div>
      </div>
    </Modal>
  );
}

export function MesinAliasDeleteModal({
  row,
  deleting,
  deleteError,
  onClose,
  onConfirm,
}: {
  row: MesinAliasRow | null;
  deleting: boolean;
  deleteError: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={row !== null}
      title="Hapus Job Desc"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button type="button" onClick={onConfirm} disabled={deleting} className="btn btn-primary btn-primary-size">
            {deleting ? "Menghapus..." : "Hapus"}
          </button>
        </>
      }
    >
      {deleteError ? (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {deleteError}
        </div>
      ) : null}
      <p className="text-sm text-zinc-600">
        Yakin ingin menghapus job desc{" "}
        <span className="font-mono font-semibold text-zinc-800">{row?.jobdescNorm}</span>?
        Tindakan ini tidak dapat dibatalkan.
      </p>
    </Modal>
  );
}
