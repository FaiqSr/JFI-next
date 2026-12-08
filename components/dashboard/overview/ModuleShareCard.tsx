"use client";

import { Layers } from "lucide-react";
import type { DashboardStats } from "@/lib/client/types";

export const OVERVIEW_MODULE_LABELS: Record<string, string> = {
  ring1: "Ring 1",
  ring2: "Ring 2",
  ring3: "Ring 3",
  djg: "DJG",
  se: "SE",
  gnm: "GNM",
};

/** Menampilkan distribusi jumlah lembar kerja per modul secara berperingkat. */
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
    }))
    .sort((a, b) => b.count - a.count);

  const max = Math.max(...entries.map((entry) => entry.count), 1);
  const total = entries.reduce((acc, entry) => acc + entry.count, 0);

  return (
    <section className="card-panel animate-rise flex flex-col overflow-hidden sm:col-span-2 xl:col-span-1">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div className="flex items-center gap-2">
          <Layers size={15} className="shrink-0 text-slate-400" />
          <h3 className="text-sm font-extrabold tracking-tight text-slate-900">Sebaran per Modul</h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-2.5 p-5">
        {entries.map(({ key, count, label }) => (
          <div key={key} className="flex items-center gap-3">
            <span className="w-14 shrink-0 truncate text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {label}
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <span
                className="block h-full rounded-full bg-slate-400"
                style={{ width: `${Math.round((count / max) * 100)}%` }}
              />
            </span>
            <span className="w-10 shrink-0 text-right text-xs font-extrabold tabular-nums text-slate-900">
              {count.toLocaleString("id-ID")}
            </span>
            <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-slate-400">
              {total > 0 ? `${Math.round((count / total) * 100)}%` : "0%"}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
