"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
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
      title={editing ? "Edit role" : "Tambah role"}
      subtitle="Nama role otomatis disimpan dalam huruf kapital"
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
            Nama role <span className="text-red-500">*</span>
          </span>
          <input
            value={form.name}
            onChange={(e) => onChange({ name: e.target.value })}
            disabled={editing?.name === ADMIN_ROLE}
            placeholder="CONTOH: SUPERVISOR"
            className="field-input font-mono text-xs uppercase"
          />
          <span className="text-xs text-neutral-500">
            Hanya huruf, angka, dan underscore
          </span>
        </label>

        <label className="field">
          <span className="field-label">Deskripsi</span>
          <input
            value={form.description}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder="Ringkasan tanggung jawab role"
            className="field-input"
          />
        </label>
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
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return permissions;
    return permissions.filter(
      (p) =>
        p.code.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q),
    );
  }, [permissions, query]);

  return (
    <Modal
      open={Boolean(target)}
      title={`Izin role · ${target?.name ?? ""}`}
      onClose={onClose}
      wide
      header={
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-medium text-neutral-900">Matriks izin role</h3>
            {target?.name ? <span className="stamp-tag">{target.name}</span> : null}
          </div>
          <p className="mt-0.5 text-xs text-neutral-500">
            Pilih izin bawaan yang berlaku untuk semua pengguna dengan role ini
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
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="control min-w-52 flex-1">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode atau deskripsi izin"
              className="control-input"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Bersihkan pencarian"
                className="shrink-0 rounded p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
              >
                <X size={13} strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
          <span className="font-mono text-xs tabular-nums text-neutral-500">
            {selected.size} / {permissions.length} dipilih
          </span>
        </div>

        <div className="overflow-hidden rounded-lg border border-neutral-200/90 bg-white">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-400">Tidak ada izin yang cocok</p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {filtered.map((permission) => (
                <label
                  key={permission.code}
                  className="flex cursor-pointer items-start gap-3 px-4 py-2.5 transition-colors hover:bg-neutral-50/80"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 rounded border-neutral-300 accent-neutral-900"
                    checked={selected.has(permission.code)}
                    onChange={(e) => onToggle(permission.code, e.target.checked)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-xs text-neutral-900">
                      {permission.code}
                    </span>
                    {permission.description ? (
                      <span className="mt-0.5 block text-xs text-neutral-500">
                        {permission.description}
                      </span>
                    ) : null}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
