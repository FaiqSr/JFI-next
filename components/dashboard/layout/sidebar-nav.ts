"use client";

import {
  Boxes,
  CircleDot,
  ClipboardList,
  Database,
  Disc,
  KeyRound,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { hasPermission, PERM } from "@/lib/client/auth/permission";
import { allowedAreas, type ModuleCode } from "@/lib/client/config/areas";
import type { ModuleCountKey } from "@/lib/client/hooks/dashboard-filter";
import type { AuthUser } from "@/lib/client/types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: string;
  countKey?: ModuleCountKey;
  matchPrefix?: boolean;
}

export interface NavCategory {
  id: string;
  label: string;
  items: NavItem[];
}

const ALL_PRODUCTION_ITEMS: NavItem[] = [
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

export function buildSidebarCategories(user: AuthUser | null): NavCategory[] {
  const canLhp = hasPermission(user, PERM.LHP_READ);
  const canMaster = hasPermission(user, PERM.LHP_MASTER_READ);
  const canManageUsers = hasPermission(user, PERM.USERS_MANAGE);
  const canManageRoles = hasPermission(user, PERM.ROLES_MANAGE);

  const allowedHrefs = new Set(
    allowedAreas(user).map((area) => MODULE_HREF_BY_AREA[area]),
  );
  const productionItems = ALL_PRODUCTION_ITEMS.filter((item) => allowedHrefs.has(item.href));

  const analyticsItems: NavItem[] = [];
  if (canLhp) {
    analyticsItems.push({
      href: "/dashboard/lhp",
      label: "Laporan LHP",
      icon: ClipboardList,
      matchPrefix: true,
    });
  }
  if (canMaster) {
    analyticsItems.push({
      href: "/dashboard/master",
      label: "Master data",
      icon: Database,
      matchPrefix: true,
    });
  }

  const settingsItems: NavItem[] = [];
  if (canManageUsers) {
    settingsItems.push({ href: "/dashboard/users", label: "Pengguna", icon: Users });
  }
  if (canManageRoles) {
    settingsItems.push({ href: "/dashboard/roles", label: "Role & hak akses", icon: KeyRound });
  }

  const categories: NavCategory[] = [
    { id: "production", label: "Lini produksi", items: productionItems },
  ];

  if (analyticsItems.length > 0) {
    categories.push({ id: "analytics", label: "Laporan & master", items: analyticsItems });
  }

  if (settingsItems.length > 0) {
    categories.push({ id: "settings", label: "Pengaturan", items: settingsItems });
  }

  return categories.filter((category) => category.items.length > 0);
}

export function getUserInitials(user: AuthUser | null): string {
  return (user?.full_name || user?.username || "U")
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
