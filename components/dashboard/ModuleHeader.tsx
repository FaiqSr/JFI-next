"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Module page header: dark icon chip + extrabold title + description. */
export function ModuleHeader({
  icon: Icon,
  title,
  description,
  eyebrow,
  actions,
}: {
  /** Lucide icon component (reference API). */
  icon?: LucideIcon;
  /** Pre-rendered icon node — alternative to `icon`. */
  iconNode?: ReactNode;
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <div className={`flex animate-rise items-start gap-3 ${eyebrow ? "mt-2" : ""}`}>
          {Icon ? (
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-900 text-white shadow-card">
              <Icon size={18} strokeWidth={2} />
            </div>
          ) : null}
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">{title}</h2>
            {description ? (
              <p className="mt-1 max-w-[80ch] text-sm leading-relaxed text-slate-500">{description}</p>
            ) : null}
          </div>
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
