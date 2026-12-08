"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { canUseDashboard, hasPermission, PERM } from "@/lib/client/auth/permission";
import { hasAreaRule, type ModuleCode } from "@/lib/client/config/areas";
import { DashboardFilterProvider } from "@/lib/client/hooks/dashboard-filter";
import type { AuthUser } from "@/lib/client/types";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

const TITLES: { match: (path: string) => boolean; title: string }[] = [
  { match: (p) => p === "/dashboard", title: "Dashboard" },
  { match: (p) => p === "/dashboard/ring-1", title: "Produksi Ring 1" },
  { match: (p) => p === "/dashboard/ring-2", title: "Produksi Ring 2" },
  { match: (p) => p === "/dashboard/ring-3", title: "Produksi Ring 3" },
  { match: (p) => p === "/dashboard/se", title: "Produksi SE" },
  { match: (p) => p === "/dashboard/djg", title: "Produksi DJG" },
  { match: (p) => p === "/dashboard/gnm", title: "Produksi GNM" },
  { match: (p) => p === "/dashboard/lhp/normal", title: "LHP Normal" },
  { match: (p) => p === "/dashboard/lhp/oee", title: "Laporan OEE" },
  { match: (p) => p === "/dashboard/lhp/efisiensi/machine", title: "Efisiensi Mesin" },
  { match: (p) => p === "/dashboard/lhp/efisiensi/operator", title: "Efisiensi Operator" },
  { match: (p) => p === "/dashboard/lhp/rekap/machine", title: "Rekap Efisiensi Mesin" },
  { match: (p) => p === "/dashboard/lhp/rekap/operator", title: "Rekap Efisiensi Operator" },
  { match: (p) => p === "/dashboard/lhp", title: "Laporan LHP" },
  { match: (p) => p === "/dashboard/master/kode-lhp", title: "Tabel Effisien" },
  { match: (p) => p === "/dashboard/master/mesin-alias", title: "Tabel Job Desc" },
  { match: (p) => p === "/dashboard/users", title: "User Management" },
  { match: (p) => p === "/dashboard/roles", title: "Role & Hak Akses" },
  { match: (p) => p === "/dashboard/profile", title: "Profil Saya" },
];

function titleFor(path: string): string {
  return TITLES.find((item) => item.match(path))?.title ?? "Dashboard";
}

const MODULE_HREF_BY_AREA: Record<string, { path: string; area: ModuleCode }> = {
  "/dashboard/ring-1": { path: "/dashboard/ring-1", area: "RING_1" },
  "/dashboard/ring-2": { path: "/dashboard/ring-2", area: "RING_2" },
  "/dashboard/ring-3": { path: "/dashboard/ring-3", area: "RING_3" },
  "/dashboard/se": { path: "/dashboard/se", area: "SE" },
  "/dashboard/djg": { path: "/dashboard/djg", area: "DJG" },
  "/dashboard/gnm": { path: "/dashboard/gnm", area: "GNM" },
};

function isPathAllowed(path: string, user: AuthUser): boolean {
  if (path.startsWith("/dashboard/lhp")) {
    return hasPermission(user, PERM.LHP_READ) || hasPermission(user, PERM.LHP_MASTER_READ);
  }
  if (path.startsWith("/dashboard/master")) {
    return hasPermission(user, PERM.LHP_MASTER_READ);
  }
  if (path.startsWith("/dashboard/users")) return hasPermission(user, PERM.USERS_MANAGE);
  if (path.startsWith("/dashboard/roles")) return hasPermission(user, PERM.ROLES_MANAGE);
  const entry = MODULE_HREF_BY_AREA[path];
  if (entry) return hasAreaRule(user, entry.area, "access");
  return true;
}

export function DashboardShell({
  initialUser,
  children,
}: {
  initialUser: AuthUser;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user, setUser } = useSession();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeUser = status === "loggedOut" ? null : (user ?? initialUser);

  useEffect(() => {
    if (status === "loading") {
      setUser(initialUser);
    }
  }, [status, initialUser, setUser]);

  useEffect(() => {
    if (status === "loggedOut") {
      router.replace("/login");
      return;
    }
    if (!activeUser) return;
    if (!canUseDashboard(activeUser)) {
      router.replace("/entry");
      return;
    }
    if (!isPathAllowed(pathname, activeUser)) {
      router.replace("/dashboard");
    }
  }, [status, activeUser, router, pathname]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSidebarOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!activeUser || !canUseDashboard(activeUser)) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Memuat dashboard...</p>
      </main>
    );
  }

  return (
    <DashboardFilterProvider>
      <div className="flex min-h-dvh bg-slate-50">
        {sidebarOpen ? (
          <div
            role="presentation"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          />
        ) : null}

        <Sidebar
          mobileOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onNavigate={() => setSidebarOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <Header title={titleFor(pathname)} onToggleSidebar={() => setSidebarOpen((v) => !v)} />
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-[1440px]">{children}</div>
          </main>
        </div>
      </div>
    </DashboardFilterProvider>
  );
}
