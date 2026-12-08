"use client";

import { useEffect, useRef, useState } from "react";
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
      className={`group flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors duration-150 ${
        active
          ? "bg-slate-900 font-bold text-white shadow-card"
          : "font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      <Icon
        size={16}
        strokeWidth={active ? 2.25 : 1.75}
        className={active ? "text-white" : "text-slate-400 group-hover:text-slate-900"}
      />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {showCount ? (
        <span
          title={countHint}
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums transition-opacity duration-150 ${
            active
              ? "bg-white/20 text-white"
              : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-700"
          } ${countLoading ? "opacity-50" : ""}`}
        >
          {count.toLocaleString("id-ID")}
        </span>
      ) : null}
    </Link>
  );
}

/** Navigasi samping dashboard dengan kategori collapsible dan izin berbasis rule. */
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
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Tutup menu akun saat klik di luar area menu atau menekan Escape.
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

  function toggleCategory(id: string) {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-70 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-300 ease-out-soft lg:sticky lg:top-0 lg:z-auto lg:translate-x-0 ${
        mobileOpen ? "translate-x-0 shadow-lifted" : "-translate-x-full"
      }`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/jfi-logo.png"
            alt="Logo JEIL FAJAR INDONESIA"
            className="size-9 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold leading-tight tracking-[-0.01em] text-slate-900">
              JEIL FAJAR INDONESIA
            </p>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Dashboard Produksi
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-soft size-8 lg:hidden"
          onClick={onClose ?? onNavigate}
          aria-label="Tutup menu navigasi"
        >
          <X size={16} />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        {canDashboard ? (
          <SidebarItem
            item={{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }}
            active={pathname === "/dashboard"}
            onNavigate={onNavigate}
          />
        ) : null}

        <div className="my-3 border-t border-slate-200" />

        {categories.map((category, index) => {
          const isOpen = !collapsed[category.id];
          return (
            <div key={category.id} className={index > 0 ? "pt-3" : undefined}>
              <button
                type="button"
                className="flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-xs font-extrabold uppercase tracking-[0.08em] text-slate-400 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-600"
                aria-expanded={isOpen}
                onClick={() => toggleCategory(category.id)}
              >
                <span className="truncate">{category.label}</span>
                <ChevronDown
                  size={14}
                  className={`shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
              {isOpen ? (
                <div className="animate-rise mt-1 space-y-0.5">
                  {category.items.map((item) => (
                    <SidebarItem
                      key={item.href}
                      item={item}
                      active={pathname === item.href}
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
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div ref={menuRef} className="relative">
          {menuOpen ? (
            <div className="animate-rise absolute bottom-full left-0 right-0 mb-2 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-pop">
              <Link
                href="/dashboard/profile"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate?.();
                }}
                className="flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900"
              >
                <UserRound size={16} strokeWidth={1.75} className="text-slate-400" />
                Profile
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  signOut();
                }}
                className="flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-semibold text-red-600 transition-colors duration-150 hover:bg-red-50"
              >
                <LogOut size={16} strokeWidth={1.75} />
                Logout
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors duration-150 hover:bg-slate-100"
          >
            <div className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-slate-900 text-sm font-extrabold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900">
                {user?.full_name || user?.username}
              </p>
              <p className="truncate text-xs text-slate-500">@{user?.username}</p>
            </div>
            <ChevronDown
              size={15}
              className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>
      </div>
    </aside>
  );
}
