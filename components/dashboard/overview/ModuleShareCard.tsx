"use client";

import type { DashboardStats } from "@/lib/client/types";

export const OVERVIEW_MODULE_LABELS: Record<string, string> = {
  ring1: "Ring 1",
  ring2: "Ring 2",
  ring3: "Ring 3",
  djg: "DJG",
  se: "SE",
  gnm: "GNM",
};

const MODULE_STAMPS: Record<string, string> = {
  ring1: "R1",
  ring2: "R2",
  ring3: "R3",
  se: "SE",
  djg: "DJG",
  gnm: "GNM",
};

export function ModuleShareCard({
  stats,
  onlyKeys,
}: {
  stats: DashboardStats;
  onlyKeys?: string[];
}) {
  const keys = onlyKeys ?? Object.keys(OVERVIEW_MODULE_LABELS);
  const entries = keys
    .map((key) => ({
      key,
      count: stats.moduleCounts?.[key] ?? 0,
      label: OVERVIEW_MODULE_LABELS[key],
      stamp: MODULE_STAMPS[key] ?? key.toUpperCase(),
    }))
    .sort((a, b) => b.count - a.count);

  const max = Math.max(...entries.map((entry) => entry.count), 1);
  const total = entries.reduce((acc, entry) => acc + entry.count, 0);

  return (
    <section className="card-panel flex flex-col p-5">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium text-neutral-900">Sebaran per modul</h2>
        <span className="font-mono text-xs tabular-nums text-neutral-500">
          {total.toLocaleString("id-ID")} lembar
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-3.5">
        {entries.map(({ key, count, label, stamp }, index) => (
          <div key={key} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="stamp-tag w-9 justify-center">{stamp}</span>
                <span className="truncate font-normal text-neutral-700">{label}</span>
              </div>
              <div className="flex shrink-0 items-baseline gap-2 font-mono tabular-nums">
                <span className="font-medium text-neutral-900">
                  {count.toLocaleString("id-ID")}
                </span>
                <span className="w-8 text-right text-[11px] text-neutral-400">
                  {total > 0 ? `${Math.round((count / total) * 100)}%` : "0%"}
                </span>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className={`h-full rounded-full ${index === 0 && count > 0 ? "bg-neutral-900" : "bg-neutral-300"}`}
                style={{ width: `${Math.round((count / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
