"use client";

import type { ReactNode } from "react";

/**
 * KPI card — eyebrow label + icon chip, big tabular value, optional subtitle,
 * unit and trend line. Values keep their original tone semantics via `tone`.
 */
export function MetricCard({
  title,
  label,
  value,
  subtitle,
  hint,
  unit,
  icon,
  tone = "default",
  trend,
}: {
  /** Preferred prop name (reference API). */
  title?: string;
  /** Legacy alias for `title`, still supported by older call sites. */
  label?: string;
  value: string | number;
  subtitle?: string;
  hint?: string;
  unit?: string;
  icon?: ReactNode;
  tone?: "default" | "positive" | "negative" | "neutral";
  trend?: string;
}) {
  const heading = title ?? label ?? "";

  const toneClass =
    tone === "positive"
      ? "text-emerald-600"
      : tone === "negative"
        ? "text-red-600"
        : tone === "neutral"
          ? "text-slate-500"
          : "text-slate-900";

  const display =
    typeof value === "number" && Number.isFinite(value) ? value.toLocaleString("id-ID") : value;

  return (
    <div className="card-panel flex animate-rise flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="eyebrow min-w-0 truncate">{heading}</span>
        {icon ? (
          <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900">
            {icon}
          </div>
        ) : null}
      </div>

      <div className="mt-5 flex flex-col">
        <div className="flex items-baseline gap-1.5">
          <span className={`text-2xl font-extrabold leading-none tracking-tight tabular-nums ${toneClass}`}>
            {display}
          </span>
          {unit ? <span className="text-sm font-semibold text-slate-500">{unit}</span> : null}
        </div>

        {subtitle || hint ? (
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{subtitle ?? hint}</p>
        ) : null}

        {trend ? (
          <div className="mt-3 inline-flex w-fit items-center gap-1 text-xs font-bold text-slate-500">
            <span>{trend}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
