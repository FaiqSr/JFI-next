"use client";

import { useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { AlertTriangle, Info } from "lucide-react";
import { DialogBackdrop, DialogPanel, useEscapeKey } from "./Modal";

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

/** Pengganti imperatif `window.confirm` — resolve dengan pilihan pengguna. */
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
    <DialogBackdrop onDismiss={() => onResult(false)}>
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
    </DialogBackdrop>
  );
}

/** Pengganti imperatif `window.alert` — resolve saat pengguna menutup dialog. */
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
    <DialogBackdrop onDismiss={onResult}>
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
    </DialogBackdrop>
  );
}

/** Prompt teks imperatif — resolve dengan string input, atau null jika dibatalkan. */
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
    <DialogBackdrop onDismiss={() => onResult(null)}>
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
    </DialogBackdrop>
  );
}
