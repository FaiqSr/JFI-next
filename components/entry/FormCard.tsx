"use client";

import type { ReactNode } from "react";

interface FormCardProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

/** Section card with title + 2-column grid (entry area). */
export function FormCard({ title, children, action }: FormCardProps) {
  return (
    <section className="card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-zinc-900">{title}</h2>
        {action}
      </div>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </section>
  );
}
