"use client";

import type { AuthUser, Permission, Role } from "@/lib/client/types";
import { Modal } from "@/components/dashboard/ui/Dialog";
import { PermissionOverrideGroups } from "./PermissionOverrideGroups";

export interface UserFormState {
  username: string;
  password: string;
  full_name: string;
  role_id: string;
}

export function UserFormModal({
  open,
  editing,
  form,
  roles,
  formError,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  open: boolean;
  editing: AuthUser | null;
  form: UserFormState;
  roles: Role[];
  formError: string | null;
  saving: boolean;
  onChange: (patch: Partial<UserFormState>) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <Modal
      open={open}
      title={editing ? "Edit pengguna" : "Tambah pengguna"}
      subtitle={editing ? `Memperbarui akun @${editing.username}` : "Buat akun baru dan tentukan role awalnya"}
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
        <label className="field">
          <span className="field-label">
            Username <span className="text-red-500">*</span>
          </span>
          <input
            value={form.username}
            onChange={(e) => onChange({ username: e.target.value })}
            placeholder="nama.pengguna"
            className="field-input font-mono text-xs"
          />
        </label>

        <label className="field">
          <span className="field-label">
            Role <span className="text-red-500">*</span>
          </span>
          <select
            value={form.role_id}
            onChange={(e) => onChange({ role_id: e.target.value })}
            className="field-input"
          >
            <option value="">Pilih role</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field sm:col-span-2">
          <span className="field-label">
            Nama lengkap <span className="text-red-500">*</span>
          </span>
          <input
            value={form.full_name}
            onChange={(e) => onChange({ full_name: e.target.value })}
            placeholder="Nama lengkap pengguna"
            className="field-input"
          />
        </label>

        <label className="field sm:col-span-2">
          <span className="field-label">
            {editing ? "Kata sandi baru (opsional)" : "Kata sandi"}
            {!editing ? <span className="ml-0.5 text-red-500">*</span> : null}
          </span>
          <input
            type="password"
            value={form.password}
            onChange={(e) => onChange({ password: e.target.value })}
            placeholder={editing ? "Kosongkan bila tidak ingin mengubah" : "Minimal 8 karakter"}
            className="field-input"
          />
        </label>
      </div>
    </Modal>
  );
}

export function UserOverridesModal({
  target,
  overrides,
  permissions,
  saving,
  onSetOverrides,
  onClose,
  onSave,
}: {
  target: AuthUser | null;
  overrides: Record<string, "ALLOW" | "DENY" | "">;
  permissions: Permission[];
  saving: boolean;
  onSetOverrides: React.Dispatch<React.SetStateAction<Record<string, "ALLOW" | "DENY" | "">>>;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Modal
      open={Boolean(target)}
      title={`Override izin · ${target?.username ?? ""}`}
      onClose={onClose}
      wide
      header={
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-medium text-neutral-900">Override izin akun</h3>
            {target?.username ? <span className="stamp-tag">@{target.username}</span> : null}
          </div>
          <p className="mt-0.5 text-xs text-neutral-500">
            Allow menambah izin di luar role, Deny mencabut izin, Warisan mengikuti role
          </p>
        </div>
      }
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="btn btn-primary btn-default"
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </>
      }
    >
      <PermissionOverrideGroups
        overrides={overrides}
        setOverrides={onSetOverrides}
        descriptions={Object.fromEntries(permissions.map((p) => [p.code, p.description ?? ""]))}
      />
    </Modal>
  );
}
