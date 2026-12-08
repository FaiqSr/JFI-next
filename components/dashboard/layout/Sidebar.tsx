"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LayoutDashboard, LogOut, UserRound, X } from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { useDashboardFilter } from "@/lib/client/hooks/dashboard-filter";
import { buildSidebarCategories, getUserInitials, type NavItem } from "./sidebar-nav";

function SidebarItem({
  item,
  active,
  onNavigate,
  count,
  countHint,
  countLoading,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
  count?: number;
  countHint?: string;
  countLoading?: boolean;
}) {
  const Icon = item.icon;
  const showCount = typeof count === "number" && Number.isFinite(count);
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`group flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-colors duration-150 ease-out-soft ${
        active
          ? "bg-neutral-100 font-medium text-neutral-900 ring-1 ring-inset ring-neutral-200/90"
          : "font-normal text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900"
      }`}
    >
      <Icon
        size={16}
        strokeWidth={1.5}
        className={`shrink-0 ${active ? "text-neutral-900" : "text-neutral-400 group-hover:text-neutral-700"}`}
      />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {showCount ? (
        <span
          title={countHint}
          className={`shrink-0 font-mono text-xs tabular-nums transition-opacity duration-150 ${
            active ? "text-neutral-700" : "text-neutral-400 group-hover:text-neutral-600"
          } ${countLoading ? "opacity-40" : ""}`}
        >
          {count.toLocaleString("id-ID")}
        </span>
      ) : null}
    </Link>
  );
}

export function Sidebar({
  onNavigate,
  mobileOpen = true,
  onClose,
}: {
  onNavigate?: () => void;
  mobileOpen?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { user, signOut } = useSession();
  const dashboardFilter = useDashboardFilter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const canDashboard = hasPermission(user, PERM.DASHBOARD_ACCESS);
  const categories = buildSidebarCategories(user);
  const initials = getUserInitials(user);

  function isItemActive(item: NavItem) {
    if (item.matchPrefix) {
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    }
    return pathname === item.href;
  }

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-64 shrink-0 flex-col border-r border-neutral-200/90 bg-white transition-transform duration-300 ease-out-soft lg:sticky lg:top-0 lg:z-auto lg:translate-x-0 ${
        mobileOpen ? "translate-x-0 shadow-lifted" : "-translate-x-full"
      }`}
    >
      <div className="flex h-14 items-center justify-between gap-2 border-b border-neutral-200/80 px-4">
        <Link href="/dashboard" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5">
          <Image
            src="/assets/jfi-logo.png"
            alt="Logo Jeil Fajar Indonesia"
            width={28}
            height={28}
            className="size-7 shrink-0 object-contain"
            priority
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight text-neutral-900">
              Jeil Fajar Indonesia
            </p>
            <p className="truncate text-xs leading-tight text-neutral-500">Tracking produksi</p>
          </div>
        </Link>
        <button
          type="button"
          className="btn btn-soft size-8 p-0 lg:hidden"
          onClick={onClose ?? onNavigate}
          aria-label="Tutup menu navigasi"
        >
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        {canDashboard ? (
          <SidebarItem
            item={{ href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard }}
            active={pathname === "/dashboard"}
            onNavigate={onNavigate}
          />
        ) : null}

        {categories.map((category) => (
          <div key={category.id} className="pt-6">
            <p className="px-2.5 pb-2 text-xs font-medium text-neutral-400">{category.label}</p>
            <div className="space-y-0.5">
              {category.items.map((item) => (
                <SidebarItem
                  key={item.href}
                  item={item}
                  active={isItemActive(item)}
                  onNavigate={onNavigate}
                  count={
                    item.countKey && dashboardFilter?.moduleCounts
                      ? dashboardFilter.moduleCounts[item.countKey]
                      : undefined
                  }
                  countHint={
                    item.countKey && dashboardFilter
                      ? `Data tersubmit · ${dashboardFilter.label}`
                      : undefined
                  }
                  countLoading={dashboardFilter?.loading}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-neutral-200/80 p-3">
        <div ref={menuRef} className="relative">
          {menuOpen ? (
            <div className="animate-scale-in absolute bottom-full left-0 right-0 mb-2 overflow-hidden rounded-xl border border-neutral-200/90 bg-white p-1 shadow-pop">
              <Link
                href="/dashboard/profile"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate?.();
                }}
                className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-normal text-neutral-700 transition-colors duration-150 hover:bg-neutral-100 hover:text-neutral-900"
              >
                <UserRound size={16} strokeWidth={1.5} className="text-neutral-400" />
                Profil saya
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  signOut();
                }}
                className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-normal text-red-600 transition-colors duration-150 hover:bg-red-50"
              >
                <LogOut size={16} strokeWidth={1.5} />
                Keluar
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors duration-150 hover:bg-neutral-100"
          >
            <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-neutral-200 bg-neutral-100 font-mono text-xs font-medium text-neutral-700">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium leading-tight text-neutral-900">
                {user?.full_name || user?.username}
              </p>
              <p className="truncate text-xs leading-tight text-neutral-500">@{user?.username}</p>
            </div>
            <ChevronDown
              size={16}
              strokeWidth={1.5}
              className={`shrink-0 text-neutral-400 transition-transform duration-200 ease-out-soft ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>
      </div>
    </aside>
  );
}
