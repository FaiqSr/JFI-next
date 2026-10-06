"use client";

import type { ReactNode } from "react";

const DEFAULT_SUBTITLE =
  "Fill in the required information, product details, and production quantities.";

/** Form page header: serif title + subtitle (entry area). */
export function PageHeader({
  title,
  subtitle = DEFAULT_SUBTITLE,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3 pt-2">
      <div className="min-w-0">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-zinc-900">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}

/** JFI roundel used on the landing and login screens. */
export function EntryLogo({ size = 200 }: { size?: number }) {
  return (
    <div className="flex items-center justify-center" style={{ height: size, width: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/jfi-logo.svg" alt="Logo JEIL FAJAR INDONESIA" className="h-full w-full object-contain" />
    </div>
  );
}
