"use client";

import type { Permission, Role } from "@/lib/client/types";
import { Modal } from "@/components/dashboard/ui/Dialog";

const ADMIN_ROLE = "ADMIN";

export interface RoleFormState {
  name: string;
  description: string;
}

export function RoleFormModal({
  open,
  editing,
  form,
  formError,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  open: boolean;
  editing: Role | null;
  form: RoleFormState;
  formError: string | null;
  saving: boolean;
  onChange: (patch: Partial<RoleFormState>) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <Modal
      open={open}
      title={editing ? "Edit Role" : "Tambah Role"}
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
          <label className="field-label mb-1 block">Nama Role *</label>
          <input
            value={form.name}
            onChange={(e) => onChange({ name: e.target.value })}
            disabled={editing?.name === ADMIN_ROLE}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm uppercase outline-none focus:border-zinc-900 disabled:bg-zinc-100"
          />
          <p className="mt-1 text-[11px] text-zinc-400">
            Disimpan UPPERCASE; hanya huruf, angka, dan underscore.
          </p>
        </div>
        <div>
          <label className="field-label mb-1 block">Deskripsi</label>
          <input
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
            className="field-input"
          />
        </div>
      </div>
    </Modal>
  );
}

export function RolePermissionsModal({
  target,
  permissions,
  selected,
  saving,
  onToggle,
  onClose,
  onSave,
}: {
  target: Role | null;
  permissions: Permission[];
  selected: Set<string>;
  saving: boolean;
  onToggle: (code: string, checked: boolean) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Modal
      open={Boolean(target)}
      title={`Izin Role · ${target?.name ?? ""}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button type="button" onClick={onSave} disabled={saving} className="btn btn-primary btn-primary-size">
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      <div className="space-y-2">
        {permissions.map((permission) => (
          <label
            key={permission.code}
            className="flex items-start gap-3 rounded-lg border border-zinc-200 px-3 py-2"
          >
            <input
              type="checkbox"
              className="mt-0.5"
              checked={selected.has(permission.code)}
              onChange={(e) => onToggle(permission.code, e.target.checked)}
            />
            <span className="min-w-0">
              <span className="block font-mono text-xs text-zinc-800">{permission.code}</span>
              <span className="block text-[11px] text-zinc-500">{permission.description}</span>
            </span>
          </label>
        ))}
      </div>
    </Modal>
  );
}
