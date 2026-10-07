"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { AlertTriangle, Info, X } from "lucide-react";

interface ConfirmDialogOptions {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface AlertDialogOptions {
  title: string;
  message: ReactNode;
  okLabel?: string;
}

interface PromptDialogOptions {
  title: string;
  message?: ReactNode;
  placeholder?: string;
  defaultValue?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

function useEscapeKey(handler: () => void) {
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

function DialogPanel({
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

function Shell({ onDismiss, children }: { onDismiss: () => void; children: ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[3px]"
      onClick={onDismiss}
    >
      {children}
    </div>
  );
}

function mountDialog(): { root: ReturnType<typeof createRoot>; el: HTMLDivElement } {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  return { root, el };
}

function unmountDialog(root: ReturnType<typeof createRoot>, el: HTMLDivElement) {
  root.unmount();
  el.remove();
}

/** Imperative replacement for window.confirm — resolves with the user's choice. */
export function confirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const { root, el } = mountDialog();
    const finish = (value: boolean) => {
      unmountDialog(root, el);
      resolve(value);
    };
    root.render(<ConfirmDialogBody options={options} onResult={finish} />);
  });
}

function ConfirmDialogBody({
  options,
  onResult,
}: {
  options: ConfirmDialogOptions;
  onResult: (value: boolean) => void;
}) {
  useEscapeKey(() => onResult(false));
  const confirmLabel = options.confirmLabel ?? "Konfirmasi";
  const cancelLabel = options.cancelLabel ?? "Batal";
  return (
    <Shell onDismiss={() => onResult(false)}>
      <DialogPanel
        title={options.title}
        icon={
          options.danger ? (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600">
              <AlertTriangle size={16} />
            </span>
          ) : undefined
        }
        onClose={() => onResult(false)}
      >
        <div className="px-6 py-4">
          <div className="text-sm leading-relaxed text-slate-600">{options.message}</div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            autoFocus
            className="btn btn-secondary btn-default"
            onClick={() => onResult(false)}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${options.danger ? "btn-danger btn-default" : "btn-primary btn-primary-size"}`}
            onClick={() => onResult(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </DialogPanel>
    </Shell>
  );
}

/** Imperative replacement for window.alert — resolves once the user dismisses it. */
export function alertDialog(options: AlertDialogOptions): Promise<void> {
  return new Promise((resolve) => {
    const { root, el } = mountDialog();
    const finish = () => {
      unmountDialog(root, el);
      resolve();
    };
    root.render(<AlertDialogBody options={options} onResult={finish} />);
  });
}

function AlertDialogBody({
  options,
  onResult,
}: {
  options: AlertDialogOptions;
  onResult: () => void;
}) {
  useEscapeKey(onResult);
  return (
    <Shell onDismiss={onResult}>
      <DialogPanel
        title={options.title}
        icon={
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <Info size={16} />
          </span>
        }
        onClose={onResult}
      >
        <div className="px-6 py-4">
          <div className="text-sm leading-relaxed text-slate-600">{options.message}</div>
        </div>
        <div className="flex items-center justify-end border-t border-slate-200 px-6 py-4">
          <button type="button" autoFocus className="btn btn-primary btn-primary-size" onClick={onResult}>
            {options.okLabel ?? "Mengerti"}
          </button>
        </div>
      </DialogPanel>
    </Shell>
  );
}

/** Imperative text prompt — resolves with the value, or null when cancelled. */
export function promptDialog(options: PromptDialogOptions): Promise<string | null> {
  return new Promise((resolve) => {
    const { root, el } = mountDialog();
    const finish = (value: string | null) => {
      unmountDialog(root, el);
      resolve(value);
    };
    root.render(<PromptDialogBody options={options} onResult={finish} />);
  });
}

function PromptDialogBody({
  options,
  onResult,
}: {
  options: PromptDialogOptions;
  onResult: (value: string | null) => void;
}) {
  const [value, setValue] = useState(options.defaultValue ?? "");
  useEscapeKey(() => onResult(null));
  return (
    <Shell onDismiss={() => onResult(null)}>
      <DialogPanel title={options.title} onClose={() => onResult(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onResult(value);
          }}
        >
          <div className="flex flex-col gap-3 px-6 py-4">
            {options.message ? (
              <div className="text-sm leading-relaxed text-slate-600">{options.message}</div>
            ) : null}
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={options.placeholder}
              className="field-input"
            />
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
            <button type="button" className="btn btn-secondary btn-default" onClick={() => onResult(null)}>
              {options.cancelLabel ?? "Batal"}
            </button>
            <button type="submit" className="btn btn-primary btn-primary-size">
              {options.confirmLabel ?? "Simpan"}
            </button>
          </div>
        </form>
      </DialogPanel>
    </Shell>
  );
}

/**
 * Declarative popup shell used by the record modals. Built from the same panel
 * tokens as the imperative dialogs above so both look identical.
 */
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
  /** Replaces the default-title block in the header when provided. */
  header?: ReactNode;
  /** Optional trailing element (e.g. a required-progress chip) in the header. */
  headerExtra?: ReactNode;
}) {
  useEscapeKey(onClose);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[3px]"
      onClick={onClose}
      role="presentation"
    >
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
    </div>
  );
}

/** Declarative confirm dialog kept for call sites that prefer controlled props. */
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
    <Shell onDismiss={onCancel}>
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
    </Shell>
  );
}
