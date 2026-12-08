"use client";

import { useState } from "react";

interface FieldProps {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  required?: boolean;
  error?: string;
  hint?: string;
  placeholder?: string;
  fullWidth?: boolean;
  /** Locks the input: the value comes from the session and cannot be edited. */
  readOnly?: boolean;
  /** Small muted helper shown under a read-only field. */
  note?: string;
  suggestions?: string[];
}

/** Text input with an optional ARIA combobox autocomplete (used for Size). */
export function Field({
  label,
  value,
  onChange,
  required = false,
  error,
  hint,
  placeholder,
  fullWidth = false,
  readOnly = false,
  note,
  suggestions,
}: FieldProps) {
  const [open, setOpen] = useState(false);
  const filtered =
    suggestions?.filter((suggestion) => suggestion.toLowerCase().includes(value.toLowerCase())) ?? [];
  const hasSuggestions = Boolean(suggestions && suggestions.length > 0);
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const listId = `field-${slug}-listbox`;

  return (
    <label className={`relative block ${fullWidth ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required ? <span className="ml-0.5 text-red-500">*</span> : null}
        {readOnly ? (
          <span className="ml-1.5 align-middle text-[10px] font-bold uppercase tracking-wide text-zinc-400">
            terkunci
          </span>
        ) : null}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        onFocus={() => hasSuggestions && setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 100)}
        placeholder={placeholder}
        readOnly={readOnly}
        aria-readonly={readOnly}
        role={hasSuggestions ? "combobox" : undefined}
        aria-expanded={hasSuggestions ? open : undefined}
        aria-controls={hasSuggestions ? listId : undefined}
        aria-autocomplete={hasSuggestions ? "list" : undefined}
        className={`input-field ${readOnly ? "cursor-not-allowed bg-slate-100 text-zinc-500" : ""} ${
          error ? "border-red-400 bg-red-50" : ""
        }`}
      />
      {hasSuggestions && open && filtered.length > 0 ? (
        <div
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-48 w-full overflow-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          {filtered.map((suggestion) => (
            <button
              type="button"
              key={suggestion}
              role="option"
              aria-selected={suggestion === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange?.(suggestion);
                setOpen(false);
              }}
              className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
            >
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}
      {hint && !error ? <span className="mt-1 block text-xs text-amber-600">{hint}</span> : null}
      {note && !error ? <span className="mt-1 block text-xs text-zinc-400">{note}</span> : null}
      {error ? <span className="mt-1 block text-xs text-red-500">{error}</span> : null}
    </label>
  );
}
