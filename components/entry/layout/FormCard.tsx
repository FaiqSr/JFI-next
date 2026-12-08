"use client";

import type { ReactNode } from "react";

interface FormCardProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;

  step?: number;

  eyebrow?: string;

  hint?: string;
}

export function FormCard({ title, children, action, step, eyebrow, hint }: FormCardProps) {
  return (
    <section className="card">
      <div className="entry-card-head">
        {step ? <span className="entry-step-badge">{step}</span> : null}
        <div className="min-w-0 flex-1">
          {eyebrow ? (
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              {eyebrow}
            </p>
          ) : null}
          <h2 className="text-base font-bold leading-tight text-zinc-900">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{hint}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}
