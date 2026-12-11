"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ListFilter, Search, X } from "lucide-react";

export interface SelectFilterOption {
  label: string;
  value: string;
  count?: number;
  disabled?: boolean;
}

interface BaseProps {
  label: string;
  options: SelectFilterOption[];
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
  fullWidth?: boolean;
}

interface MultiProps extends BaseProps {
  multiple: true;
  selected: string[];
  onChange: (next: string[]) => void;
}

interface SingleProps extends BaseProps {
  multiple?: false;
  selected: string;
  onChange: (next: string) => void;
  allLabel?: string;
}

export type SearchableSelectFilterProps = MultiProps | SingleProps;

export function SearchableSelectFilter(props: SearchableSelectFilterProps) {
  const {
    label,
    options,
    searchPlaceholder = `Cari ${label.toLowerCase()}...`,
    emptyMessage = "Tidak ada pilihan cocok.",
    className = "",
    fullWidth = false,
  } = props;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  const selectedValues = useMemo(
    () => (props.multiple ? props.selected : props.selected ? [props.selected] : []),
    [props.multiple, props.selected],
  );
  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);
  const hasSelection = selectedValues.length > 0;

  function handleSelect(value: string) {
    if (props.multiple) {
      if (selectedSet.has(value)) {
        props.onChange(props.selected.filter((v) => v !== value));
      } else {
        props.onChange([...props.selected, value]);
      }
    } else {
      props.onChange(props.selected === value ? "" : value);
      setOpen(false);
    }
  }

  function handleClear() {
    if (props.multiple) props.onChange([]);
    else props.onChange("");
  }

  const triggerText = useMemo(() => {
    if (!hasSelection) return label;
    if (props.multiple) {
      if (props.selected.length === 1) {
        const match = options.find((o) => o.value === props.selected[0]);
        return `${label}: ${match?.label ?? props.selected[0]}`;
      }
      return `${label} (${props.selected.length})`;
    }
    const match = options.find((o) => o.value === props.selected);
    return `${label}: ${match?.label ?? props.selected}`;
  }, [hasSelection, label, options, props.multiple, props.selected]);

  return (
    <div
      ref={containerRef}
      className={`relative ${fullWidth ? "w-full" : "w-full lg:w-auto"} ${className}`}
    >
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label={`Filter ${label}`}
          onClick={() => setOpen((v) => !v)}
          className={`flex h-9 w-full items-center justify-between gap-2 border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${
            hasSelection
              ? "rounded-l-lg border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800"
              : "rounded-lg border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
          } ${fullWidth ? "" : "lg:w-auto lg:max-w-56"}`}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <ListFilter
              size={13}
              strokeWidth={1.75}
              className={hasSelection ? "shrink-0 text-neutral-300" : "shrink-0 text-neutral-400"}
            />
            <span className="truncate">{triggerText}</span>
          </span>
          <ChevronDown
            size={13}
            strokeWidth={1.75}
            className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""} ${
              hasSelection ? "text-neutral-300" : "text-neutral-400"
            }`}
          />
        </button>

        {hasSelection ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label={`Hapus filter ${label}`}
            className="grid h-9 w-8 shrink-0 place-items-center rounded-r-lg border border-l-0 border-neutral-900 bg-neutral-900 text-neutral-300 transition-colors hover:bg-neutral-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
          >
            <X size={13} strokeWidth={2} />
          </button>
        ) : null}
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label={`Pilihan filter ${label}`}
          className="absolute left-0 top-full z-30 mt-1.5 w-full min-w-60 rounded-xl border border-neutral-200 bg-white shadow-pop lg:w-72"
        >
          <div className="flex items-center gap-2 border-b border-neutral-100 px-3 py-2">
            <Search size={13} strokeWidth={1.75} className="shrink-0 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full bg-transparent text-xs text-neutral-800 outline-none placeholder:text-neutral-400"
              autoFocus
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={`Bersihkan pencarian ${label}`}
                className="rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X size={12} strokeWidth={2} />
              </button>
            ) : null}
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5" role="listbox" aria-multiselectable={props.multiple || undefined}>
            {!props.multiple && !query.trim() ? (
              <button
                type="button"
                role="option"
                aria-selected={!hasSelection}
                onClick={() => {
                  props.onChange("");
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  !hasSelection
                    ? "bg-neutral-100 font-semibold text-neutral-900"
                    : "font-medium text-neutral-600 hover:bg-neutral-50"
                }`}
              >
                <span>{props.allLabel ?? `Semua ${label.toLowerCase()}`}</span>
                {!hasSelection ? <Check size={12} strokeWidth={2.5} className="text-neutral-900" /> : null}
              </button>
            ) : null}

            {filteredOptions.length === 0 ? (
              <p className="px-2.5 py-4 text-center text-xs text-neutral-400">{emptyMessage}</p>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selectedSet.has(opt.value);
                const isDisabled = Boolean(opt.disabled || opt.count === 0);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    disabled={isDisabled && !checked}
                    onClick={() => handleSelect(opt.value)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      checked
                        ? "bg-neutral-100 font-semibold text-neutral-900"
                        : isDisabled
                          ? "cursor-not-allowed text-neutral-300"
                          : "font-medium text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {props.multiple ? (
                        <span
                          className={`grid size-4 shrink-0 place-items-center rounded border transition-colors ${
                            checked
                              ? "border-neutral-900 bg-neutral-900 text-white"
                              : "border-neutral-300 bg-white text-transparent"
                          }`}
                        >
                          <Check size={11} strokeWidth={3} />
                        </span>
                      ) : null}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {opt.count !== undefined ? (
                        <span className="font-mono text-[11px] tabular-nums text-neutral-400">
                          {opt.count}
                        </span>
                      ) : null}
                      {!props.multiple && checked ? (
                        <Check size={12} strokeWidth={2.5} className="text-neutral-900" />
                      ) : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {hasSelection ? (
            <div className="flex items-center justify-between border-t border-neutral-100 bg-neutral-50 px-3 py-2 text-xs">
              <span className="text-neutral-500">
                {props.multiple ? `${selectedValues.length} dipilih` : "1 dipilih"}
              </span>
              <button
                type="button"
                onClick={handleClear}
                className="font-medium text-neutral-700 hover:text-neutral-900"
              >
                Reset
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
