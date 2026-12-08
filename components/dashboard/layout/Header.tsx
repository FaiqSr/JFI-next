"use client";

import { Menu } from "lucide-react";

export function Header({ title, onToggleSidebar }: { title: string; onToggleSidebar: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-neutral-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:hidden">
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label="Buka menu navigasi"
        className="btn btn-soft size-9 p-0"
      >
        <Menu size={16} strokeWidth={1.5} />
      </button>

      <span className="min-w-0 truncate text-sm font-medium text-neutral-900">{title}</span>
    </header>
  );
}
