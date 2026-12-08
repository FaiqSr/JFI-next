"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

const DEFAULT_SUBTITLE =
  "Fill in the required information, product details, and production quantities.";

export function PageHeader({
  title,
  subtitle = DEFAULT_SUBTITLE,
  eyebrow = "Work Sheet",
  user,
  action,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  user?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/entry"
            aria-label="Kembali ke menu worksheet"
            className="shrink-0 transition active:scale-95"
          >
            <Image
              src="/assets/jfi-logo.png"
              alt="Logo JEIL FAJAR INDONESIA"
              width={44}
              height={44}
              className="size-11 object-contain"
              priority
            />
          </Link>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
              {eyebrow}
            </p>
            <h1 className="truncate font-serif text-xl font-bold leading-tight tracking-tight text-zinc-900 sm:text-2xl">
              {title}
            </h1>
            {user ? (
              <p className="mt-0.5 truncate text-xs font-medium text-slate-500">{user}</p>
            ) : null}
          </div>
        </div>
        {action ? <div className="shrink-0 pt-1">{action}</div> : null}
      </div>
      {subtitle ? (
        <p className="mt-2 border-l-2 border-amber-400 pl-3 text-xs leading-relaxed text-slate-500">
          {subtitle}
        </p>
      ) : null}
    </header>
  );
}

export function EntryLogo({ size = 200 }: { size?: number }) {
  return (
    <div className="flex items-center justify-center" style={{ height: size, width: size }}>
      <Image
        src="/assets/jfi-logo.png"
        alt="Logo JEIL FAJAR INDONESIA"
        width={size}
        height={size}
        className="h-full w-full object-contain"
        priority
      />
    </div>
  );
}
