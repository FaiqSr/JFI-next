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
      title={editing ? "Edit User" : "Tambah User"}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button type="button" onClick={onSubmit} disabled={saving} className="btn btn-primary btn-primary-size">
            Simpan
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
          <label className="mb-1 block text-xs font-medium text-zinc-600">Username *</label>
          <input
            value={form.username}
            onChange={(e) => onChange({ username: e.target.value })}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">Nama Lengkap *</label>
          <input
            value={form.full_name}
            onChange={(e) => onChange({ full_name: e.target.value })}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">
            {editing ? "Password Baru (opsional)" : "Password *"}
          </label>
          <input
            type="password"
            value={form.password}
            onChange={(e) => onChange({ password: e.target.value })}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">Role *</label>
          <select
            value={form.role_id}
            onChange={(e) => onChange({ role_id: e.target.value })}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          >
            <option value="">— Pilih role —</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
        </div>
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
      title={`Override Izin · ${target?.username ?? ""}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-default">
            Batal
          </button>
          <button type="button" onClick={onSave} disabled={saving} className="btn btn-primary btn-primary-size">
            Simpan
          </button>
        </>
      }
    >
      <p className="mb-3 text-xs text-zinc-500">
        ALLOW menambah izin di luar role; DENY mencabut izin dari role. Kosong = warisan role.
        Rule area produksi (mis. <span className="font-mono">production:ring-1:access</span>) menentukan
        halaman dashboard yang bisa dibuka.
      </p>
      <PermissionOverrideGroups
        overrides={overrides}
        setOverrides={onSetOverrides}
        descriptions={Object.fromEntries(permissions.map((p) => [p.code, p.description ?? ""]))}
      />
    </Modal>
  );
}
