"use client";

import type { Option } from "@/lib/client/config/options";

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  required?: boolean;
  error?: string;
  hint?: string;
  placeholder?: string;
  fullWidth?: boolean;
  disabled?: boolean;
}

/** Dropdown; `NONE_OPTION` is expected as the first option. */
export function SelectField({
  label,
  value,
  onChange,
  options,
  required = false,
  error,
  hint,
  placeholder,
  fullWidth = false,
  disabled = false,
}: SelectFieldProps) {
  const noneSelected = options[0]?.value === value && value !== "";
  return (
    <label className={`block ${fullWidth ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required ? <span className="ml-0.5 text-red-500">*</span> : null}
      </span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`input-field appearance-none bg-[#FAFAFA] pr-8 disabled:cursor-not-allowed disabled:opacity-60 ${
          noneSelected ? "text-amber-700" : ""
        } ${error ? "border-red-400 bg-red-50" : ""}`}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && !error ? <span className="mt-1 block text-xs text-amber-600">{hint}</span> : null}
      {error ? <span className="mt-1 block text-xs text-red-500">{error}</span> : null}
    </label>
  );
}
