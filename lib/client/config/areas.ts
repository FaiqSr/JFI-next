"use client";

import type { ProductionModule } from "../types";

export type LhpAreaCode = "RING_1" | "RING_2" | "RING_3" | "SE";
export type ModuleCode = "RING_1" | "RING_2" | "RING_3" | "DJG" | "SE" | "GNM";

export const LHP_AREAS: LhpAreaCode[] = ["RING_1", "RING_2", "RING_3", "SE"];
export const ALL_AREA_CODES: ModuleCode[] = ["RING_1", "RING_2", "RING_3", "DJG", "SE", "GNM"];

export const AREA_LABELS: Record<ModuleCode, string> = {
  RING_1: "Ring 1",
  RING_2: "Ring 2",
  RING_3: "Ring 3",
  DJG: "Double Jacket Gasket",
  SE: "Sealing Element",
  GNM: "Gasket Non Metal",
};

export const AREA_SHORT: Record<ModuleCode, string> = {
  RING_1: "R1",
  RING_2: "R2",
  RING_3: "R3",
  DJG: "DJG",
  SE: "SE",
  GNM: "GNM",
};

export interface DashboardModule {
  key: "ring1" | "ring2" | "ring3" | "djg" | "se" | "gnm";
  slug: ProductionModule;
  code: ModuleCode;
  label: string;
  title: string;
  fgKey: string;
  rejectKey: string | null;
  icon: string;
}

export const DASHBOARD_MODULES: DashboardModule[] = [
  { key: "ring1", slug: "ring-satu", code: "RING_1", label: "Ring 1", title: "Produksi Ring 1", fgKey: "finishGoodFG", rejectKey: "reject", icon: "disc" },
  { key: "ring2", slug: "ring-dua", code: "RING_2", label: "Ring 2", title: "Produksi Ring 2", fgKey: "finishGoodFG", rejectKey: "reject", icon: "circle-dot" },
  { key: "ring3", slug: "ring-tiga", code: "RING_3", label: "Ring 3", title: "Produksi Ring 3", fgKey: "finishGoodFG", rejectKey: "reject", icon: "disc" },
  { key: "djg", slug: "djg", code: "DJG", label: "DJG", title: "Produksi DJG", fgKey: "fg", rejectKey: null, icon: "boxes" },
  { key: "se", slug: "se", code: "SE", label: "SE", title: "Produksi SE", fgKey: "finishGoodFG", rejectKey: "reject", icon: "shield-check" },
  { key: "gnm", slug: "gnm", code: "GNM", label: "GNM", title: "Produksi GNM", fgKey: "finishGoodFG", rejectKey: "reject", icon: "boxes" },
];

export function dashboardModule(key: string): DashboardModule | undefined {
  return DASHBOARD_MODULES.find((m) => m.key === key);
}

export const AREA_SLUGS: Record<ModuleCode, string> = {
  RING_1: "ring-1",
  RING_2: "ring-2",
  RING_3: "ring-3",
  DJG: "djg",
  SE: "se",
  GNM: "gnm",
};

export type AreaAction = "access" | "read" | "create" | "update" | "delete" | "manage";
export const AREA_ACTIONS: AreaAction[] = ["access", "read", "create", "update", "delete", "manage"];

export function areaRule(code: ModuleCode, action: AreaAction): string {
  return `production:${AREA_SLUGS[code]}:${action}`;
}

export function areasOfPermissions(permissions: string[] | undefined | null): ModuleCode[] {
  const list = permissions ?? [];
  return ALL_AREA_CODES.filter((code) =>
    AREA_ACTIONS.some((action) => list.includes(areaRule(code, action))),
  );
}

export function hasAreaRule(
  user: { role_name?: string; permissions?: string[] } | null | undefined,
  code: ModuleCode,
  action: AreaAction,
): boolean {
  if (!user) return false;
  if (user.role_name === "ADMIN" || user.permissions?.includes("*")) return true;
  return (user.permissions ?? []).includes(areaRule(code, action));
}

export function allowedAreas(user: { role_name?: string; permissions?: string[] } | null | undefined): ModuleCode[] {
  if (!user) return [];
  if (user.role_name === "ADMIN" || user.permissions?.includes("*")) return [...ALL_AREA_CODES];
  return areasOfPermissions(user.permissions);
}

export const FOREMAN_ROLE_TO_AREA: Record<string, ModuleCode> = {};

export function foremanAreaOfRole(roleName: string): ModuleCode | null {
  void roleName;
  return null;
}
