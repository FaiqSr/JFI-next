"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ListFilter, Search, X } from "lucide-react";
import type { Option } from "@/lib/client/config/options";

interface JobDescFilterProps {
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
}

/**
 * Multi-select Job Description popover filter for dashboard production tables.
 * Displays a compact trigger button ("Job Desc" or "Job Desc (N)") with an
 * inline clear button and a searchable checkbox list inside the popover.
 */
export function JobDescFilter({ options, selected, onChange }: JobDescFilterProps) {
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

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  function toggleValue(value: string) {
    if (selectedSet.has(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  }

  const hasSelection = selected.length > 0;

  return (
    <div ref={containerRef} className="relative w-full lg:w-auto">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors duration-150 lg:w-auto ${
          hasSelection
            ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800"
            : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
        }`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <ListFilter size={13} className={hasSelection ? "text-slate-300" : "text-slate-500"} />
          <span>{hasSelection ? `Job Desc (${selected.length})` : "Job Desc"}</span>
        </span>
        <span className="flex items-center gap-1">
          {hasSelection ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Hapus filter job desc"
              onClick={(e) => {
                e.stopPropagation();
                onChange([]);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onChange([]);
                }
              }}
              className="rounded p-0.5 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
            >
              <X size={12} />
            </span>
          ) : null}
          <ChevronDown
            size={13}
            className={`transition-transform duration-150 ${open ? "rotate-180" : ""} ${
              hasSelection ? "text-slate-300" : "text-slate-400"
            }`}
          />
        </span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Filter Job Description"
          className="absolute left-0 top-full z-30 mt-1.5 w-full min-w-64 rounded-xl border border-slate-200 bg-white shadow-pop lg:w-72"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
            <Search size={13} className="shrink-0 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari job desc..."
              className="w-full bg-transparent text-xs text-slate-700 outline-none placeholder:text-slate-400"
              autoFocus
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Bersihkan pencarian job desc"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={12} />
              </button>
            ) : null}
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5">
            {filteredOptions.length === 0 ? (
              <p className="px-2.5 py-4 text-center text-xs text-slate-400">Tidak ada pilihan cocok.</p>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selectedSet.has(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      checked ? "bg-slate-100 font-semibold text-slate-900" : "font-medium text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleValue(opt.value)}
                      className="sr-only"
                    />
                    <span
                      className={`grid size-4 shrink-0 place-items-center rounded border transition-colors ${
                        checked
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-300 bg-white text-transparent"
                      }`}
                    >
                      <Check size={11} strokeWidth={3} />
                    </span>
                    <span className="truncate">{opt.label}</span>
                  </label>
                );
              })
            )}
          </div>

          {hasSelection ? (
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-2 text-xs">
              <span className="font-medium text-slate-500">{selected.length} dipilih</span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="font-bold text-slate-700 hover:text-slate-900"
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
