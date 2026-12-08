"use client";

import type { Option } from "@/lib/client/config/options";

interface ShiftSelectorProps {
  label?: string;
  value: string | number | null;
  onChange: (value: string) => void;
  options?: Option[];
  required?: boolean;
  error?: string;
  disabled?: boolean;
}

const DEFAULT_OPTIONS: Option[] = [
  { label: "Shift 1", value: "1" },
  { label: "Shift 2", value: "2" },
];

/**
 * Selectable shift chips (segmented buttons), matching the mobile app. Pressing
 * the active chip clears the selection.
 */
export function ShiftSelector({
  label = "Shift",
  value,
  onChange,
  options = DEFAULT_OPTIONS,
  required = false,
  error,
  disabled = false,
}: ShiftSelectorProps) {
  const current = value === null || value === undefined ? "" : String(value);
  return (
    <div className="sm:col-span-2 block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required ? <span className="ml-0.5 text-red-500">*</span> : null}
      </span>
      <div className="flex gap-2">
        {options.map((option) => {
          const isActive = current === option.value;
          return (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              aria-pressed={isActive}
              onClick={() => onChange(isActive ? "" : option.value)}
              className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "border-black bg-black text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
              } ${disabled ? "opacity-50" : ""}`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {error ? <span className="mt-1 block text-xs text-red-500">{error}</span> : null}
    </div>
  );
}
