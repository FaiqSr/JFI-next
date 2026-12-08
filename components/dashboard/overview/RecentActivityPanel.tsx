"use client";

import type { ElementType, ReactNode } from "react";
import { ListChecks } from "lucide-react";
import { formatDateTime } from "@/lib/client/format/time";
import type { DashboardStats } from "@/lib/client/types";

export function OverviewPanel({
  icon: Icon,
  title,
  bodyClassName = "p-5",
  children,
}: {
  icon: ElementType;
  title: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className="card-panel animate-rise flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon size={15} className="shrink-0 text-slate-400" />
          <h3 className="truncate text-sm font-extrabold tracking-tight text-slate-900">{title}</h3>
        </div>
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
      icon={ListChecks}
      title="Aktivitas Produksi Terbaru"
      bodyClassName="gap-2 overflow-y-auto px-5 pt-4 pb-4 max-h-[320px]"
    >
      {activities.length > 0 ? (
        activities.map((activity) => (
          <div
            key={`${activity.module}-${activity.id}`}
            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-extrabold text-white">
                {activity.module}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900">
                  {activity.soNo || "SO-N/A"} - {activity.namaOperator}
                </div>
                <div className="truncate text-[11px] text-slate-500">
                  {activity.productName || "General Product"}
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-xs font-extrabold tabular-nums text-slate-900">
                {activity.finishGood ?? 0} pcs
              </div>
              <div className="text-[11px] tabular-nums text-slate-400">
                {formatDateTime(activity.createdAt)}
              </div>
            </div>
          </div>
        ))
      ) : (
        <div className="flex flex-col items-center justify-center gap-1 py-14 text-center">
          <p className="text-sm text-slate-400">Belum ada data aktivitas</p>
        </div>
      )}
    </OverviewPanel>
  );
}
