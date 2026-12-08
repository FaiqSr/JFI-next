/**
 * Barrel ekspor ulang primitif efisiensi LHP agar seluruh impor dan mock test tetap kompatibel.
 * Seluruh waktu pada lapisan server bersatuan MENIT (konversi ke jam dilakukan di dashboard).
 */
export type {
  EntityKind,
  EfficiencyView,
  EfficiencyQuery,
  OperatorIdentity,
  FlatRow,
  Totals,
} from "./efficiency/types";

export {
  b64url,
  identityNorm,
  decodeKey,
  operatorIdentity,
  machineIdentity,
  parseEfficiencyQuery,
  resolvePeriod,
} from "./efficiency/query";

export {
  AGG_KEYS,
  round2,
  round3,
  mean,
  emptyTotals,
  periodMetrics,
  aggregateTotals,
} from "./efficiency/metrics";
