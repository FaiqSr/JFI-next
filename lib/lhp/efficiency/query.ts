import { AppError } from "@/lib/http";
import { LHP_AREAS, type LhpArea } from "@/lib/constants";
import { isValidDate, isValidMonth } from "@/lib/utils";
import type { EfficiencyQuery, EfficiencyView, EntityKind, OperatorIdentity } from "./types";

export function b64url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

/**
 * Normalisasi identitas untuk kunci base64url: NFKC, rapikan spasi berulang,
 * trim, dan lowercase agar variasi penulisan nama tidak dihitung ganda.
 */
export function identityNorm(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function decodeKey(value: string): string | null {
  try {
    return Buffer.from(value, "base64url").toString("utf8");
  } catch {
    return null;
  }
}

export function operatorIdentity(
  name: string,
  operatorId: number | null,
  rowId: number,
): OperatorIdentity {
  if (operatorId !== null && Number.isFinite(operatorId) && operatorId > 0) {
    return { key: `operator:id:${operatorId}`, identity: "id" };
  }
  if (name && name.trim() !== "") {
    return { key: `operator:legacy:${b64url(identityNorm(name))}`, identity: "legacy" };
  }
  return { key: `operator:unknown:${rowId}`, identity: "unknown" };
}

export function machineIdentity(namaMesin: string | null): { key: string; identity: string } {
  if (namaMesin && namaMesin.trim() !== "") {
    return { key: `machine:${b64url(identityNorm(namaMesin))}`, identity: "machine" };
  }
  return { key: "machine:unknown", identity: "unknown" };
}

function clampInt(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

/** Memvalidasi query laporan efisiensi dan melempar `AppError(400)` jika tidak sesuai kontrak. */
export function parseEfficiencyQuery(
  searchParams: URLSearchParams,
  view: EfficiencyView,
): EfficiencyQuery {
  const issues: string[] = [];

  const area = (searchParams.get("area") ?? "").toUpperCase();
  if (!LHP_AREAS.includes(area as LhpArea)) {
    issues.push(`area must be one of ${LHP_AREAS.join(", ")}`);
  }

  const entity = (searchParams.get("entity") ?? "") as EntityKind;
  if (entity !== "machine" && entity !== "operator") {
    issues.push("entity must be machine or operator");
  }

  const month = searchParams.get("month") ?? undefined;
  const dateFrom = searchParams.get("dateFrom") ?? undefined;
  const dateTo = searchParams.get("dateTo") ?? undefined;

  if (month && (dateFrom || dateTo)) issues.push("month cannot be combined with dateFrom/dateTo");
  if (month && !isValidMonth(month)) issues.push("month must be YYYY-MM");
  if (dateFrom && !isValidDate(dateFrom)) {
    issues.push("dateFrom must be a valid date in YYYY-MM-DD format");
  }
  if (dateTo && !isValidDate(dateTo)) issues.push("dateTo must be a valid date in YYYY-MM-DD format");
  if (dateFrom && dateTo && dateFrom > dateTo) issues.push("dateFrom must not exceed dateTo");

  if (view === "recap" && !month) issues.push("recap requires month=YYYY-MM");
  if ((view === "entities" || view === "daily") && !month && !(dateFrom && dateTo)) {
    issues.push("Provide month or both dateFrom and dateTo");
  }

  const entityKey = searchParams.get("entityKey") ?? undefined;
  const machineKey = searchParams.get("machineKey") ?? undefined;

  if (view === "daily") {
    if (!entityKey) issues.push("entityKey is required for daily");
    else if (!entityKey.startsWith(`${entity}:`)) issues.push("entityKey must match entity");
    if (machineKey && entity !== "operator") {
      issues.push("machineKey is only valid for operator detail");
    }
    if (machineKey && !machineKey.startsWith("machine:")) {
      issues.push("machineKey must start with machine:");
    }
  } else if (entityKey || machineKey) {
    issues.push("Entity keys are only accepted by daily");
  }

  if (issues.length > 0) throw new AppError(issues.join("; "), 400);

  return {
    area: area as LhpArea,
    entity,
    month,
    dateFrom,
    dateTo,
    search: searchParams.get("search") ?? undefined,
    page: clampInt(searchParams.get("page"), 1, 1_000_000, 1),
    pageSize: clampInt(searchParams.get("pageSize"), 1, 200, 20),
    entityKey,
    machineKey,
  };
}

/** Mengubah parameter `month` menjadi rentang tanggal awal-akhir bulan, atau memakai tanggal eksplisit. */
export function resolvePeriod(query: EfficiencyQuery): { from?: string; to?: string } {
  if (query.month) {
    const [year, month] = query.month.split("-").map(Number);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return { from: `${query.month}-01`, to: `${query.month}-${String(lastDay).padStart(2, "0")}` };
  }
  return { from: query.dateFrom, to: query.dateTo };
}
