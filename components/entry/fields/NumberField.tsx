"use client";

interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  required?: boolean;
  error?: string;
  hint?: string;
  unit?: string;
  fullWidth?: boolean;
}

/** Numeric input: empty -> null, otherwise `max(0, floor(value))`. */
export function NumberField({
  label,
  value,
  onChange,
  required = false,
  error,
  hint,
  unit,
  fullWidth = false,
}: NumberFieldProps) {
  return (
    <label className={`block ${fullWidth ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required ? <span className="ml-0.5 text-red-500">*</span> : null}
      </span>
      <div className="relative">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={value ?? ""}
          onChange={(e) => {
            const raw = e.target.value;
            onChange(raw === "" ? null : Math.max(0, Math.floor(Number(raw))));
          }}
          className={`input-field text-right font-mono ${unit ? "pr-14" : ""} ${
            error ? "border-red-400 bg-red-50" : ""
          }`}
        />
        {unit ? (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">
            {unit}
          </span>
        ) : null}
      </div>
      {hint && !error ? <span className="mt-1 block text-xs text-zinc-400">{hint}</span> : null}
      {error ? <span className="mt-1 block text-xs text-red-500">{error}</span> : null}
    </label>
  );
}
