"use client";

import type { ReactNode } from "react";

export function MetricCard({
  title,
  label,
  value,
  subtitle,
  hint,
  unit,
  tone = "default",
  trend,
}: {
  title?: string;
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
          ? "text-neutral-500"
          : "text-neutral-900";

  const display =
    typeof value === "number" && Number.isFinite(value) ? value.toLocaleString("id-ID") : value;

  return (
    <div className="card-panel flex flex-col justify-between p-5">
      <span className="text-xs font-medium text-neutral-500">{heading}</span>

      <div className="mt-3 flex flex-col">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`text-[28px] font-medium leading-none tracking-[-0.02em] tabular-nums ${toneClass}`}
          >
            {display}
          </span>
          {unit ? <span className="text-sm font-normal text-neutral-500">{unit}</span> : null}
        </div>

        {subtitle || hint ? (
          <p className="mt-2 text-xs text-neutral-500">{subtitle ?? hint}</p>
        ) : null}

        {trend ? (
          <p className="mt-2 font-mono text-xs tabular-nums text-neutral-500">{trend}</p>
        ) : null}
      </div>
    </div>
  );
}
