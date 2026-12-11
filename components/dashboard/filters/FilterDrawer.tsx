"use client";

import { useEffect, type ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";

export function MobileFilterTrigger({
  activeCount,
  onOpen,
  label = "Filter",
}: {
  activeCount: number;
  onOpen: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className={`btn btn-default lg:hidden ${
        activeCount > 0 ? "btn-primary" : "btn-secondary"
      }`}
    >
      <SlidersHorizontal size={14} strokeWidth={1.75} />
      <span>{label}</span>
      {activeCount > 0 ? (
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[11px] font-medium leading-none tabular-nums">
          {activeCount}
        </span>
      ) : null}
    </button>
  );
}

export function FilterDrawer({
  open,
  title = "Filter data",
  activeCount = 0,
  onClose,
  onReset,
  onApply,
  children,
}: {
  open: boolean;
  title?: string;
  activeCount?: number;
  onClose: () => void;
  onReset?: () => void;
  onApply?: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/40 backdrop-blur-[1px] lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-rise flex max-h-[85vh] w-full flex-col rounded-t-2xl border-t border-neutral-200 bg-white shadow-pop">
        <div className="flex items-center justify-between border-b border-neutral-200/80 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
            {activeCount > 0 ? <span className="stamp-tag">{activeCount} aktif</span> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel filter"
            className="grid size-8 place-items-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-900"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">{children}</div>

        <div className="flex items-center justify-between gap-2.5 border-t border-neutral-200/80 bg-neutral-50 px-5 py-3">
          {onReset ? (
            <button
              type="button"
              onClick={onReset}
              disabled={activeCount === 0}
              className="btn btn-secondary btn-default flex-1"
            >
              Reset
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              onApply?.();
              onClose();
            }}
            className="btn btn-primary btn-default flex-1"
          >
            Terapkan
          </button>
        </div>
      </div>
    </div>
  );
}
