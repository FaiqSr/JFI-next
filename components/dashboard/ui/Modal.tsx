"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, X } from "lucide-react";

let openModalCount = 0;
let prevOverflow = "";
let prevPaddingRight = "";

function lockBodyScroll() {
  if (typeof document === "undefined") return () => {};
  if (openModalCount === 0) {
    prevOverflow = document.body.style.overflow;
    prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
  openModalCount += 1;
  return () => {
    openModalCount = Math.max(0, openModalCount - 1);
    if (openModalCount === 0) {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
    }
  };
}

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
      className="animate-scale-in w-full max-w-md overflow-hidden rounded-xl border border-neutral-200/90 bg-white shadow-pop"
    >
      <div className="flex items-center justify-between gap-3 border-b border-neutral-200/80 px-6 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon}
          <h3 id={titleId} className="min-w-0 truncate text-base font-medium text-neutral-900">
            {title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="btn btn-soft size-8 shrink-0 p-0"
          aria-label="Tutup"
        >
          <X size={16} strokeWidth={1.5} />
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
  useEffect(() => lockBodyScroll(), []);

  const content = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-neutral-950/40 p-4 backdrop-blur-[2px]"
      onClick={onDismiss}
      role="presentation"
    >
      {children}
    </div>
  );

  if (typeof document === "undefined") return content;
  return createPortal(content, document.body);
}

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
  header?: ReactNode;
  headerExtra?: ReactNode;
}) {
  useEscapeKey(onClose);
  const titleId = useId();
  if (!open) return null;

  return (
    <DialogBackdrop onDismiss={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={header ? undefined : titleId}
        onClick={(e) => e.stopPropagation()}
        className={`animate-scale-in flex max-h-[88vh] w-full flex-col overflow-hidden rounded-xl border border-neutral-200/90 bg-white shadow-pop ${
          wide ? "max-w-[740px]" : "max-w-[500px]"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200/80 px-6 py-4">
          {header ?? (
            <div className="min-w-0">
              <h3 id={titleId} className="truncate text-base font-medium text-neutral-900">
                {title}
              </h3>
              {subtitle ? (
                <p className="mt-0.5 text-xs text-neutral-500">{subtitle}</p>
              ) : null}
            </div>
          )}
          <div className="flex shrink-0 items-center gap-2.5">
            {headerExtra}
            <button
              type="button"
              onClick={onClose}
              className="btn btn-soft size-8 shrink-0 p-0"
              aria-label="Tutup"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto px-6 py-5">{children}</div>

        {footer ? (
          <div className="flex items-center justify-end gap-2 border-t border-neutral-200/80 bg-neutral-50/70 px-6 py-3.5">
            {footer}
          </div>
        ) : null}
      </div>
    </DialogBackdrop>
  );
}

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
  useEscapeKey(onCancel);
  if (!open) return null;
  return (
    <DialogBackdrop onDismiss={onCancel}>
      <DialogPanel
        title={title}
        icon={
          danger ? (
            <AlertTriangle size={16} strokeWidth={1.5} className="shrink-0 text-red-600" />
          ) : undefined
        }
        onClose={onCancel}
      >
        <div className="px-6 py-5">
          <div className="text-sm leading-relaxed text-neutral-600">{message}</div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-neutral-200/80 bg-neutral-50/70 px-6 py-3.5">
          <button type="button" className="btn btn-secondary btn-default" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn btn-default ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </DialogPanel>
    </DialogBackdrop>
  );
}
