"use client";

import { AlertTriangle } from "lucide-react";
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
      title={isEditing ? "Edit job desc" : "Tambah job desc"}
      subtitle="Padanan nama job description ke nama mesin master"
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

      <div className="flex flex-col gap-4">
        <label className="field">
          <span className="field-label">
            Job description <span className="text-red-500">*</span>
          </span>
          <input
            value={form.jobdesc}
            onChange={(e) => onChange({ jobdesc: e.target.value })}
            placeholder="Contoh: CNC-01"
            className="field-input font-mono text-xs"
          />
        </label>

        <label className="field">
          <span className="field-label">Nama MC</span>
          <select
            value={form.namaMc}
            onChange={(e) => onChange({ namaMc: e.target.value })}
            className="field-input"
          >
            <option value="">Draft (belum dipetakan ke mesin)</option>
            {namaMcOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <span className="text-xs text-neutral-500">
            Kosongkan bila ingin menyimpan sebagai draft
          </span>
        </label>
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
      title="Hapus job desc"
      onClose={onClose}
      header={
        <div className="flex min-w-0 items-center gap-2.5">
          <AlertTriangle size={16} strokeWidth={1.5} className="shrink-0 text-red-600" />
          <h3 className="truncate text-base font-medium text-neutral-900">Hapus job desc</h3>
        </div>
      }
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="btn btn-danger btn-default"
          >
            {deleting ? "Menghapus..." : "Hapus"}
          </button>
        </>
      }
    >
      {deleteError ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {deleteError}
        </div>
      ) : null}
      <p className="text-sm leading-relaxed text-neutral-600">
        Yakin ingin menghapus job desc{" "}
        <span className="stamp-tag align-middle">{row?.jobdescNorm}</span>? Tindakan ini tidak dapat
        dibatalkan.
      </p>
    </Modal>
  );
}
