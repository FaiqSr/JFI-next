"use client";

import type { ProductionModule } from "../types";

/** Area / module metadata and the dashboard↔entry mapping (jaga konsistensi). */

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

/**
 * Rule-based area access. Every area owns a slug; a user may hold any subset of
 * `production:<areaSlug>:<action>` rules. `foremanAreaOfRole` is kept only as a
 * deprecated shim and no longer derives access from the role name.
 */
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

/** Every area with at least one rule the user holds. */
export function areasOfPermissions(permissions: string[] | undefined | null): ModuleCode[] {
  const list = permissions ?? [];
  return ALL_AREA_CODES.filter((code) =>
    AREA_ACTIONS.some((action) => list.includes(areaRule(code, action))),
  );
}

/** True when the user holds the specific area rule (admin / '*' bypasses). */
export function hasAreaRule(
  user: { role_name?: string; permissions?: string[] } | null | undefined,
  code: ModuleCode,
  action: AreaAction,
): boolean {
  if (!user) return false;
  if (user.role_name === "ADMIN" || user.permissions?.includes("*")) return true;
  return (user.permissions ?? []).includes(areaRule(code, action));
}

/** Areas the user may open, or every area for admin/'*'. */
export function allowedAreas(user: { role_name?: string; permissions?: string[] } | null | undefined): ModuleCode[] {
  if (!user) return [];
  if (user.role_name === "ADMIN" || user.permissions?.includes("*")) return [...ALL_AREA_CODES];
  return areasOfPermissions(user.permissions);
}

/**
 * @deprecated Role names no longer carry area scope; use `allowedAreas`.
 * Retained so legacy import sites keep compiling during the transition.
 */
export const FOREMAN_ROLE_TO_AREA: Record<string, ModuleCode> = {};

/** @deprecated Always null — access is rule-based now. */
export function foremanAreaOfRole(roleName: string): ModuleCode | null {
  void roleName;
  return null;
}
