"use client";

import type { ElementType, ReactNode } from "react";
import { formatDateTime } from "@/lib/client/format/time";
import type { DashboardStats } from "@/lib/client/types";

export function OverviewPanel({
  title,
  meta,
  bodyClassName = "",
  children,
}: {
  icon?: ElementType;
  title: string;
  meta?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className="card-panel flex flex-col p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="truncate text-sm font-medium text-neutral-900">{title}</h2>
        {meta ? <span className="shrink-0 font-mono text-xs tabular-nums text-neutral-500">{meta}</span> : null}
      </div>
      <div className={`flex flex-1 flex-col ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function RecentActivityPanel({
  activities,
}: {
  activities: DashboardStats["recentActivities"];
}) {
  return (
    <OverviewPanel
      title="Aktivitas produksi terbaru"
      meta={activities.length > 0 ? `${activities.length} entri` : undefined}
      bodyClassName="max-h-[320px] overflow-y-auto -mx-5 px-5"
    >
      {activities.length > 0 ? (
        <ul className="divide-y divide-neutral-100">
          {activities.map((activity) => (
            <li
              key={`${activity.module}-${activity.id}`}
              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="stamp-tag shrink-0">{activity.module}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-900">
                    {activity.soNo || "Tanpa SO"} · {activity.namaOperator}
                  </p>
                  <p className="truncate text-xs text-neutral-500">
                    {activity.productName || "Produk umum"}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right font-mono tabular-nums">
                <p className="text-xs font-medium text-neutral-900">
                  {(activity.finishGood ?? 0).toLocaleString("id-ID")} pcs
                </p>
                <p className="text-[11px] text-neutral-400">
                  {formatDateTime(activity.createdAt)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 items-center justify-center py-12 text-center">
          <p className="text-sm text-neutral-400">Belum ada data aktivitas</p>
        </div>
      )}
    </OverviewPanel>
  );
}
