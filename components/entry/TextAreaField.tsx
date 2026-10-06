"use client";

interface TextAreaFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
  hint?: string;
  placeholder?: string;
  fullWidth?: boolean;
  rows?: number;
}

/** Note/textarea field (defaults to 2 rows). */
export function TextAreaField({
  label,
  value,
  onChange,
  required = false,
  error,
  hint,
  placeholder,
  fullWidth = false,
  rows = 2,
}: TextAreaFieldProps) {
  return (
    <label className={`block ${fullWidth ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required ? <span className="ml-0.5 text-red-500">*</span> : null}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={`input-field resize-y ${error ? "border-red-400 bg-red-50" : ""}`}
      />
      {hint && !error ? <span className="mt-1 block text-xs text-amber-600">{hint}</span> : null}
      {error ? <span className="mt-1 block text-xs text-red-500">{error}</span> : null}
    </label>
  );
}
