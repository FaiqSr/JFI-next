"use client";

import type { ReactElement } from "react";
import type { ModuleField } from "@/lib/client/config/module-fields";

export function EditRecordField({
  field,
  value,
  hasError,
  hint,
  onChange,
}: {
  field: ModuleField;
  value: string;
  hasError: boolean;
  hint?: string;
  onChange: (value: string) => void;
}) {
  const options = field.options ?? [];
  const isSelect = field.kind === "select" || options.length > 0;
  const errorBorderClass = hasError ? " !border-red-400 focus:!border-red-500 focus:!ring-red-500/15" : "";

  let control: ReactElement;
  if (isSelect) {
    const hasCurrent = value !== "" && options.some((option) => option.value === value);
    control = (
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={hasError || undefined}
        className={`field-input cursor-pointer${errorBorderClass}`}
      >
        {field.nullable && !field.required && <option value="">- Kosong -</option>}
        {value !== "" && !hasCurrent && <option value={value}>{value}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else if (field.kind === "time") {
    control = (
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={hasError || undefined}
        className={`field-input font-mono text-xs tabular-nums${errorBorderClass}`}
      />
    );
  } else if (field.kind === "number") {
    control = (
      <div className="relative">
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={hasError || undefined}
          placeholder={field.nullable ? "-" : undefined}
          className={`field-input font-mono tabular-nums${field.unit ? " pr-14" : ""}${errorBorderClass}`}
        />
        {field.unit ? (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-neutral-400">
            {field.unit}
          </span>
        ) : null}
      </div>
    );
  } else if (field.kind === "note") {
    control = (
      <textarea
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={hasError || undefined}
        className={`field-input h-auto resize-y py-2${errorBorderClass}`}
      />
    );
  } else {
    control = (
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={hasError || undefined}
        className={`field-input${errorBorderClass}`}
      />
    );
  }

  const span = field.span === 2 || field.kind === "note" ? "sm:col-span-2" : "sm:col-span-1";

  return (
    <label className={`field ${span}`}>
      <span className="field-label flex min-h-4 items-end leading-4">
        {field.label}
        {field.required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {control}
      {hint ? <span className="text-xs text-amber-600">{hint}</span> : null}
    </label>
  );
}
