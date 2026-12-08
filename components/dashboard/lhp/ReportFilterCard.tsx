"use client";

import type { FormEvent, ReactNode } from "react";
import { Download, RefreshCw } from "lucide-react";
import { AREA_LABELS, LHP_AREAS } from "@/lib/client/config/areas";
import type { LhpArea, LhpAreaSelection } from "@/lib/client/types";

export function ReportAreaPills<T extends LhpAreaSelection>({
  value,
  lockedArea,
  includeAll = false,
  onChange,
}: {
  value: T;
  lockedArea: string | null;
  includeAll?: boolean;
  onChange: (next: T) => void;
}) {
  if (lockedArea) {
    const label =
      lockedArea in AREA_LABELS ? AREA_LABELS[lockedArea as LhpArea] : lockedArea;
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-neutral-500">Area</span>
        <span className="stamp-tag">{label}</span>
      </div>
    );
  }

  const options: { id: LhpAreaSelection; label: string }[] = [
    ...(includeAll ? [{ id: "ALL" as const, label: "Semua" }] : []),
    ...LHP_AREAS.map((area) => ({ id: area, label: AREA_LABELS[area] })),
  ];

  return (
    <div className="tab-bar" role="group" aria-label="Pilih area produksi">
      {options.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.id as T)}
            className={`tab-item h-7 px-2.5 text-xs ${active ? "tab-item-active" : ""}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function ReportFilterCard({
  topLeft,
  loading = false,
  exporting = false,
  canExport = true,
  onReload,
  onExport,
  onSubmit,
  errorMessage,
  children,
}: {
  topLeft?: ReactNode;
  loading?: boolean;
  exporting?: boolean;
  canExport?: boolean;
  onReload?: () => void;
  onExport?: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  errorMessage?: string | null;
  children: ReactNode;
}) {
  return (
    <form className="card-panel overflow-hidden" onSubmit={onSubmit}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200/80 bg-neutral-50/70 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2.5">{topLeft}</div>

        <div className="flex items-center gap-2">
          {onReload ? (
            <button
              type="button"
              className="btn btn-soft btn-compact"
              disabled={loading}
              onClick={onReload}
            >
              <RefreshCw
                size={13}
                strokeWidth={1.5}
                className={loading ? "animate-spin" : ""}
              />
              Muat ulang
            </button>
          ) : null}
          {onExport ? (
            <button
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={onExport}
              disabled={loading || exporting || !canExport}
            >
              {exporting ? (
                <RefreshCw size={13} strokeWidth={1.5} className="animate-spin" />
              ) : (
                <Download size={13} strokeWidth={1.5} />
              )}
              Export Excel
            </button>
          ) : null}
        </div>
      </div>

      <div className="px-5 py-4">
        {children}
        {errorMessage ? (
          <p className="mt-2.5 text-xs text-red-600">{errorMessage}</p>
        ) : null}
      </div>
    </form>
  );
}
