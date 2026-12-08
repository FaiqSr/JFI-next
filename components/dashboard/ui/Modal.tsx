"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { AlertTriangle, X } from "lucide-react";

export function useEscapeKey(handler: () => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  }, [handler]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function DialogPanel({
  title,
  icon,
  onClose,
  children,
}: {
  title: string;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-md animate-scale-in overflow-hidden rounded-2xl bg-white shadow-pop"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon}
          <h3 id={titleId} className="min-w-0 truncate text-base font-extrabold tracking-tight text-slate-900">
            {title}
          </h3>
        </div>
        <button type="button" onClick={onClose} className="btn btn-soft size-8 shrink-0" aria-label="Tutup">
          <X size={15} />
        </button>
      </div>
      {children}
    </div>
  );
}

export function DialogBackdrop({
  onDismiss,
  children,
}: {
  onDismiss: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[3px]"
      onClick={onDismiss}
      role="presentation"
    >
      {children}
    </div>
  );
}

/** Shell modal deklaratif untuk form maupun pratinjau detail record. */
export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide = false,
  header,
  headerExtra,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** Menggantikan blok judul bawaan di header bila diisi. */
  header?: ReactNode;
  /** Elemen tambahan di kanan header (mis. indikator progres kolom wajib). */
  headerExtra?: ReactNode;
}) {
  useEscapeKey(onClose);
  if (!open) return null;
  return (
    <DialogBackdrop onDismiss={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90vh] w-full animate-scale-in flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-pop ${
          wide ? "max-w-[720px]" : "max-w-[520px]"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          {header ?? (
            <div className="min-w-0">
              <h3 className="truncate text-lg font-extrabold tracking-tight text-slate-900">{title}</h3>
              {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
            </div>
          )}
          <div className="flex shrink-0 items-center gap-3">
            {headerExtra}
            <button type="button" onClick={onClose} className="btn btn-soft size-8 shrink-0" aria-label="Tutup">
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-6 overflow-y-auto px-6 py-5">{children}</div>

        {footer ? (
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">{footer}</div>
        ) : null}
      </div>
    </DialogBackdrop>
  );
}

/** Dialog konfirmasi deklaratif berbasis props terkontrol. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Hapus",
  cancelLabel = "Batal",
  onConfirm,
  onCancel,
  danger = true,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  if (!open) return null;
  return (
    <DialogBackdrop onDismiss={onCancel}>
      <DialogPanel
        title={title}
        icon={
          danger ? (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600">
              <AlertTriangle size={16} />
            </span>
          ) : undefined
        }
        onClose={onCancel}
      >
        <div className="px-6 py-4">
          <div className="text-sm leading-relaxed text-slate-600">{message}</div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button type="button" className="btn btn-secondary btn-default" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? "btn-danger btn-default" : "btn-primary btn-primary-size"}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </DialogPanel>
    </DialogBackdrop>
  );
}
