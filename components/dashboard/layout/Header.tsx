"use client";

import { Menu } from "lucide-react";

/** Sticky dashboard header with the mobile hamburger and page title. */
export function Header({ title, onToggleSidebar }: { title: string; onToggleSidebar: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label="Buka menu navigasi"
        className="btn btn-soft size-10 lg:hidden"
      >
        <Menu size={18} strokeWidth={2} />
      </button>

      <h1 className="min-w-0 truncate text-lg font-extrabold tracking-tight text-slate-900">
        {title}
      </h1>
    </header>
  );
}
