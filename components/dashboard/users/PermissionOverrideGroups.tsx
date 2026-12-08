"use client";

import { useMemo } from "react";

function OverrideToggle({
  value,
  onChange,
}: {
  value: "ALLOW" | "DENY" | "";
  onChange: (effect: "ALLOW" | "DENY" | "") => void;
}) {
  const options: { effect: "DENY" | "" | "ALLOW"; label: string; active: string }[] = [
    { effect: "DENY", label: "Deny", active: "bg-red-600 text-white border-red-600" },
    { effect: "", label: "None", active: "bg-slate-700 text-white border-slate-700" },
    { effect: "ALLOW", label: "Allow", active: "bg-emerald-600 text-white border-emerald-600" },
  ];
  return (
    <div className="inline-flex shrink-0 overflow-hidden rounded-lg border border-zinc-300">
      {options.map((option) => {
        const isActive = value === option.effect;
        return (
          <button
            key={option.effect || "none"}
            type="button"
            onClick={() => onChange(option.effect)}
            aria-pressed={isActive}
            className={`px-2.5 py-1 text-xs font-semibold transition-colors duration-100 ${
              isActive
                ? option.active
                : "border-l border-zinc-200 bg-white text-zinc-600 first:border-l-0 hover:bg-zinc-100"
            } ${isActive ? "border-l first:border-l-0" : ""}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function OverrideRow({
  code,
  description,
  value,
  onChange,
}: {
  code: string;
  description: string;
  value: "ALLOW" | "DENY" | "";
  onChange: (effect: "ALLOW" | "DENY" | "") => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2">
      <div className="min-w-0">
        <p className="font-mono text-xs text-zinc-800">{code}</p>
        <p className="truncate text-[11px] text-zinc-500">{description}</p>
      </div>
      <OverrideToggle value={value} onChange={onChange} />
    </div>
  );
}

/** Mengelompokkan rule akses area produksi di atas daftar izin lainnya. */
export function PermissionOverrideGroups({
  overrides,
  setOverrides,
  descriptions,
}: {
  overrides: Record<string, "ALLOW" | "DENY" | "">;
  setOverrides: React.Dispatch<React.SetStateAction<Record<string, "ALLOW" | "DENY" | "">>>;
  descriptions: Record<string, string>;
}) {
  const { area, other } = useMemo(() => {
    const codes = Object.keys(overrides);
    const areaCodes = codes.filter((code) => /^production:(ring-[123]|djg|se|gnm):/.test(code));
    const otherCodes = codes.filter((code) => !areaCodes.includes(code));
    return { area: areaCodes, other: otherCodes };
  }, [overrides]);

  const setOne = (code: string) => (effect: "ALLOW" | "DENY" | "") =>
    setOverrides((prev) => ({ ...prev, [code]: effect }));

  const renderRow = (code: string) => (
    <OverrideRow
      key={code}
      code={code}
      description={descriptions[code] ?? ""}
      value={overrides[code] ?? ""}
      onChange={setOne(code)}
    />
  );

  return (
    <div className="space-y-4">
      {area.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Akses Area Produksi
          </p>
          {area.map(renderRow)}
        </div>
      ) : null}
      {other.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Izin Lainnya</p>
          {other.map(renderRow)}
        </div>
      ) : null}
    </div>
  );
}
