"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";

function OverrideToggle({
  value,
  onChange,
}: {
  value: "ALLOW" | "DENY" | "";
  onChange: (effect: "ALLOW" | "DENY" | "") => void;
}) {
  const options: { effect: "DENY" | "" | "ALLOW"; label: string; active: string }[] = [
    { effect: "DENY", label: "Deny", active: "bg-red-600 text-white shadow-card" },
    { effect: "", label: "Warisan", active: "bg-white text-neutral-900 shadow-card" },
    { effect: "ALLOW", label: "Allow", active: "bg-emerald-600 text-white shadow-card" },
  ];
  return (
    <div className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-neutral-200 bg-neutral-100 p-0.5">
      {options.map((option) => {
        const isActive = value === option.effect;
        return (
          <button
            key={option.effect || "none"}
            type="button"
            onClick={() => onChange(option.effect)}
            aria-pressed={isActive}
            className={`h-7 rounded-md px-2 text-xs font-medium transition-colors duration-150 ${
              isActive
                ? option.active
                : "text-neutral-500 hover:text-neutral-900"
            }`}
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
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-neutral-50/80">
      <div className="min-w-0 flex-1">
        <p className="truncate font-mono text-xs text-neutral-900">{code}</p>
        {description ? (
          <p className="mt-0.5 truncate text-xs text-neutral-500">{description}</p>
        ) : null}
      </div>
      <OverrideToggle value={value} onChange={onChange} />
    </div>
  );
}

export function PermissionOverrideGroups({
  overrides,
  setOverrides,
  descriptions,
}: {
  overrides: Record<string, "ALLOW" | "DENY" | "">;
  setOverrides: React.Dispatch<React.SetStateAction<Record<string, "ALLOW" | "DENY" | "">>>;
  descriptions: Record<string, string>;
}) {
  const [query, setQuery] = useState("");

  const activeCount = useMemo(
    () => Object.values(overrides).filter((v) => v === "ALLOW" || v === "DENY").length,
    [overrides],
  );

  const { area, other } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const codes = Object.keys(overrides).filter((code) => {
      if (!q) return true;
      return (
        code.toLowerCase().includes(q) ||
        (descriptions[code] ?? "").toLowerCase().includes(q)
      );
    });
    const areaCodes = codes.filter((code) => /^production:(ring-[123]|djg|se|gnm):/.test(code));
    const otherCodes = codes.filter((code) => !areaCodes.includes(code));
    return { area: areaCodes, other: otherCodes };
  }, [overrides, query, descriptions]);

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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="control min-w-52 flex-1">
          <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode atau deskripsi izin"
            className="control-input"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Bersihkan pencarian"
              className="shrink-0 rounded p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
            >
              <X size={13} strokeWidth={1.5} />
            </button>
          ) : null}
        </div>
        <span className="font-mono text-xs tabular-nums text-neutral-500">
          {activeCount} override aktif
        </span>
      </div>

      {area.length === 0 && other.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-400">Tidak ada izin yang cocok</p>
      ) : null}

      {area.length > 0 ? (
        <section className="overflow-hidden rounded-lg border border-neutral-200/90 bg-white">
          <div className="border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-2">
            <h4 className="text-xs font-medium text-neutral-600">Akses area produksi</h4>
          </div>
          <div className="divide-y divide-neutral-100">{area.map(renderRow)}</div>
        </section>
      ) : null}

      {other.length > 0 ? (
        <section className="overflow-hidden rounded-lg border border-neutral-200/90 bg-white">
          <div className="border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-2">
            <h4 className="text-xs font-medium text-neutral-600">Izin lainnya</h4>
          </div>
          <div className="divide-y divide-neutral-100">{other.map(renderRow)}</div>
        </section>
      ) : null}
    </div>
  );
}
