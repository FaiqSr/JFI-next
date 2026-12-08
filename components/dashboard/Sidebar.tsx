"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  ChevronDown,
  CircleDot,
  ClipboardList,
  Cog,
  Disc,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { allowedAreas } from "@/lib/client/config/areas";
import { useDashboardFilter, type ModuleCountKey } from "@/lib/client/hooks/dashboard-filter";
import type { ModuleCode } from "@/lib/client/config/areas";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: string;
  /** Module key used to look up the submitted-record count badge. */
  countKey?: ModuleCountKey;
}

interface NavCategory {
  id: string;
  label: string;
  items: NavItem[];
}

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

/** Dashboard sidebar: collapsible, permission-gated categories. */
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

  function toggleCategory(id: string) {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  // Close the account menu on outside click or Escape.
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
  const lhpAccess = hasPermission(user, PERM.LHP_READ);
  const masterAccess = hasPermission(user, PERM.LHP_MASTER_READ);
  const adminAccess = hasPermission(user, PERM.USERS_MANAGE);
  const rolesAccess = hasPermission(user, PERM.ROLES_MANAGE);

  // Production links follow the user's per-area rules (admin sees them all).
  const visibleAreas = new Set<ModuleCode>(allowedAreas(user));

  const allProductionItems: NavItem[] = [
    { href: "/dashboard/ring-1", label: "Ring 1", icon: Disc, countKey: "ring1" },
    { href: "/dashboard/ring-2", label: "Ring 2", icon: CircleDot, countKey: "ring2" },
    { href: "/dashboard/ring-3", label: "Ring 3", icon: Disc, countKey: "ring3" },
    { href: "/dashboard/se", label: "Sealing Element", icon: ShieldCheck, countKey: "se" },
    { href: "/dashboard/djg", label: "Double Jacket Gasket", icon: Boxes, countKey: "djg" },
    { href: "/dashboard/gnm", label: "Gasket Non Metal", icon: Boxes, countKey: "gnm" },
  ];

  const MODULE_HREF_BY_AREA: Record<ModuleCode, string> = {
    RING_1: "/dashboard/ring-1",
    RING_2: "/dashboard/ring-2",
    RING_3: "/dashboard/ring-3",
    SE: "/dashboard/se",
    DJG: "/dashboard/djg",
    GNM: "/dashboard/gnm",
  };

  const allowedHrefs = new Set(
    [...visibleAreas].map((area) => MODULE_HREF_BY_AREA[area]),
  );
  const productionItems: NavItem[] = allProductionItems.filter((item) =>
    allowedHrefs.has(item.href),
  );

  const settingsItems: NavItem[] = [];
  if (adminAccess) {
    settingsItems.push({ href: "/dashboard/users", label: "User Management", icon: Users });
  }
  if (rolesAccess) {
    settingsItems.push({ href: "/dashboard/roles", label: "Role & Hak Akses", icon: KeyRound });
  }

  const categories: NavCategory[] = [
    { id: "production", label: "Dashboard Production", items: productionItems },
    ...(lhpAccess
      ? ([
          {
            id: "laporan",
            label: "Laporan",
            items: [{ href: "/dashboard/lhp", label: "LHP", icon: ClipboardList }],
          },
        ] as NavCategory[])
      : []),
    ...(masterAccess
      ? ([
          {
            id: "master",
            label: "Master Data",
            items: [
              { href: "/dashboard/master/kode-lhp", label: "Tabel Effisien", icon: Layers },
              { href: "/dashboard/master/mesin-alias", label: "Tabel Job Desc", icon: Cog },
            ],
          },
        ] as NavCategory[])
      : []),
    ...(settingsItems.length > 0 ? [{ id: "settings", label: "Settings", items: settingsItems }] : []),
  ].filter((category) => category.items.length > 0);

  const initials = (user?.full_name || user?.username || "U")
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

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
