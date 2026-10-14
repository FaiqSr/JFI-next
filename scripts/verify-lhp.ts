/**
 * Pure-logic verification: KODE resolution, efficiency aggregation & query rules,
 * and entry zod validation. Run: npx tsx scripts/verify-lhp.ts (no database required)
 */
import assert from "node:assert/strict";
import { buildKodeIndex, resolveKode, prosesFromProductName } from "../lib/lhp/kode";
import { computeLhpMetrics } from "../lib/lhp/calc";
import { periodMetrics, parseEfficiencyQuery, resolvePeriod } from "../lib/lhp/efficiency";
import { NONE_OPTION } from "../lib/constants";
import { ringCreateSchema, djgCreateSchema } from "../lib/validation/produksi.schema";

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    console.error(`      ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}

console.log("\n== kode resolution ==");
const master = [
  { area: "RING_1", kode: 'P1-1"', size_norm: '1"', proses: "OR", nama_mc: "PRESS1", size: '1"', class_name: "150", st: 1.5 },
  { area: "RING_1", kode: 'P1-1"-IR', size_norm: '1"', proses: "IR", nama_mc: "PRESS1", size: '1"', class_name: "150", st: 2 },
  { area: "RING_1", kode: "P1-NSTD", size_norm: "NSTD", proses: "", nama_mc: "PRESS1", size: "", class_name: null, st: 3 },
  { area: "RING_1", kode: "P2-S", size_norm: "", proses: "SOLID", nama_mc: "PRESS2", size: "", class_name: null, st: 0.25 },
  { area: "RING_1", kode: 'P2-1"', size_norm: '1"', proses: "OR", nama_mc: "PRESS2", size: '1"', class_name: null, st: 0.5 },
  { area: "RING_1", kode: "BLANK", size_norm: "", proses: "", nama_mc: "", size: "", class_name: null, st: null },
];
const alias = [
  { area: "RING_1", jobdesc_norm: "P. PRESS 1", nama_mc: "PRESS1" },
  { area: "RING_1", jobdesc_norm: "P. PRESS 2", nama_mc: "PRESS2" },
  { area: "RING_1", jobdesc_norm: "FLATTENING", nama_mc: "" },
];
const index = buildKodeIndex(master, alias);

check("exact OR match -> OK", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: '1"', productName: 'RING OR 1"' }, index);
  assert.equal(r.matchStatus, "OK");
  assert.equal(r.kode, 'P1-1"');
});
check("IR via product name -> OK", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: '1"', productName: 'RING IR 1"' }, index);
  assert.equal(r.matchStatus, "OK");
  assert.equal(r.kode, 'P1-1"-IR');
});
check("unknown size on known machine w/ NSTD row -> FALLBACK", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: '9"', productName: 'RING OR 9"' }, index);
  assert.equal(r.matchStatus, "FALLBACK");
  assert.equal(r.kode, "P1-NSTD");
});
check("unknown machine -> UNMATCHED MESIN_TIDAK_DIKENAL", () => {
  const r = resolveKode({ jobDescription: "UNKNOWN JOB", size: '1"', productName: "X" }, index);
  assert.equal(r.matchStatus, "UNMATCHED");
  assert.equal(r.reason, "MESIN_TIDAK_DIKENAL");
});
check("draft alias (nama_mc='') ignored -> UNMATCHED", () => {
  const r = resolveKode({ jobDescription: "FLATTENING", size: '1"', productName: "X" }, index);
  assert.equal(r.matchStatus, "UNMATCHED");
});
check("blank-machine rows never indexed", () => {
  const r = resolveKode({ jobDescription: "", size: "", productName: "X" }, index);
  assert.equal(r.matchStatus, "UNMATCHED");
});
check("SOLID resolves by process before size -> OK", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 2", size: '1"', productName: "SOLID" }, index);
  assert.equal(r.matchStatus, "OK");
  assert.equal(r.kode, "P2-S");
});
check("catalog machine name resolves after normalisation (no alias row)", () => {
  const r = resolveKode({ jobDescription: "PRESS1", size: '1"', productName: 'RING OR 1"' }, index);
  assert.equal(r.matchStatus, "OK");
  assert.equal(r.kode, 'P1-1"');
});
check("machine group with 2 candidates and no size match -> AMBIGUOUS", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 2", size: '7"', productName: "" }, index);
  assert.equal(r.matchStatus, "AMBIGUOUS");
  assert.equal(r.candidates, 2);
});
check("null proses stays null on the resolution", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: '9"', productName: "" }, index);
  assert.equal(r.kode, "P1-NSTD");
  assert.equal(r.proses, null);
});
check("size without inch mark ('1') still matches master 1\" -> OK", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: "1", productName: 'RING OR 1"' }, index);
  assert.equal(r.matchStatus, "OK");
  assert.equal(r.kode, 'P1-1"');
});
check("size without inch mark ('1') + IR product -> OK to IR row", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: "1", productName: 'RING IR 1"' }, index);
  assert.equal(r.matchStatus, "OK");
  assert.equal(r.kode, 'P1-1"-IR');
});
check("size with inch mark ('1\"') keeps matching (no regression)", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: '1"', productName: 'RING OR 1"' }, index);
  assert.equal(r.matchStatus, "OK");
  assert.equal(r.kode, 'P1-1"');
});
check("genuinely unknown size still falls back to NSTD", () => {
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: "7", productName: 'RING OR 7"' }, index);
  assert.equal(r.matchStatus, "FALLBACK");
  assert.equal(r.kode, "P1-NSTD");
});
check("quote-tolerant match does NOT collapse distinct sizes", () => {
  // Master only has 1" (no 1 1/2") -> a 1 1/2 entry must not borrow the 1" row.
  const r = resolveKode({ jobDescription: "P. PRESS 1", size: "1 1/2", productName: "" }, index);
  assert.equal(r.kode, "P1-NSTD");
});
check("prosesFromProductName", () => {
  assert.equal(prosesFromProductName('RING OR 4"'), "OR");
  assert.equal(prosesFromProductName('RING IR 4"'), "IR");
  assert.equal(prosesFromProductName('RING SOLID 4"'), null);
  assert.equal(prosesFromProductName("no marker"), null);
  assert.equal(prosesFromProductName(null), null);
});

console.log("\n== efficiency aggregation ==");
check("computeLhpMetrics: ST 3 decimals drives productivity/eff 3 decimals", () => {
  // ST 0.145714 -> stMargin 0.146 (3 dp). qty 100, jamProduksi 470 min ->
  // (100 * 0.146) / 470 * 100 = 3.10638... -> 3.106 (3 dp)
  const m = computeLhpMetrics({
    timeStart: "08:00", timeEnd: "15:50", st: 0.145714, qty: 100,
  });
  assert.equal(m.stMargin, 0.146, "stMargin rounded to 3 decimals");
  assert.equal(m.produktivitas, 3.106);
  assert.equal(m.eff, 3.106);
});
check("computeLhpMetrics: productivity/eff carry 3 decimals", () => {
  const m = computeLhpMetrics({ timeStart: "08:00", timeEnd: "16:00", st: 1.23456, qty: 7 });
  assert.equal(m.stMargin, 1.235);
  // (7 * 1.235) / 480 * 100 = 1.801... -> 1.801
  assert.equal(m.produktivitas, 1.801);
  assert.equal(m.eff, 1.801);
});
check("periodMetrics: productivity = mean of daily", () => {
  const rows = [
    { date: "2026-09-01", operatorKey: "operator:id:1", operatorId: 1, operatorName: "A", machineKey: "machine:M", machineName: "M", workMinutes: 480, a: 10, b: 0, c: 0, d: 0, e: 0, f: 0, totalStop: 10, productionMinutes: 470, quantity: 100, reject: 2, rework: 0, shift: 1, stMargin: null, productivity: 20, efficiency: 20 },
    { date: "2026-09-02", operatorKey: "operator:id:1", operatorId: 1, operatorName: "A", machineKey: "machine:M", machineName: "M", workMinutes: 480, a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, totalStop: 0, productionMinutes: 480, quantity: 200, reject: 0, rework: 0, shift: 1, stMargin: null, productivity: 40, efficiency: 40 },
  ];
  const totals = periodMetrics(rows);
  assert.equal(totals.workMinutes, 960);
  assert.equal(totals.quantity, 300);
  assert.equal(totals.reject, 2);
  assert.equal(totals.recondition, 2);
  assert.equal(totals.workDays, 2);
  assert.equal(totals.productivity, 30, "mean(20,40) = 30");
  assert.equal(totals.efficiency, 30);
  assert.equal(totals.timeEfficiency, 98.958, "470/480*100 to 3 decimals");
});
check("periodMetrics: capacity = qty*100/productivity", () => {
  const rows = [
    { date: "2026-09-01", operatorKey: "o", operatorId: null, operatorName: "A", machineKey: "m", machineName: "M", workMinutes: 480, a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, totalStop: 0, productionMinutes: 480, quantity: 96, reject: 0, rework: 0, shift: 1, stMargin: null, productivity: 20, efficiency: 20 },
  ];
  const totals = periodMetrics(rows);
  assert.equal(totals.capacity, 480);
});

console.log("\n== efficiency query rules ==");
check("month + dateFrom rejected", () => {
  const sp = new URLSearchParams({ area: "RING_1", entity: "machine", month: "2026-09", dateFrom: "2026-09-01" });
  assert.throws(() => parseEfficiencyQuery(sp, "entities"), /month cannot be combined/);
});
check("recap requires month", () => {
  const sp = new URLSearchParams({ area: "RING_1", entity: "machine", dateFrom: "2026-09-01", dateTo: "2026-09-30" });
  assert.throws(() => parseEfficiencyQuery(sp, "recap"), /recap requires month/);
});
check("entities/daily need month or both dates", () => {
  const sp = new URLSearchParams({ area: "RING_1", entity: "machine" });
  assert.throws(() => parseEfficiencyQuery(sp, "entities"), /Provide month or both/);
});
check("daily requires entityKey", () => {
  const sp = new URLSearchParams({ area: "RING_1", entity: "machine", month: "2026-09" });
  assert.throws(() => parseEfficiencyQuery(sp, "daily"), /entityKey is required/);
});
check("entities rejects entityKey", () => {
  const sp = new URLSearchParams({ area: "RING_1", entity: "machine", month: "2026-09", entityKey: "machine:x" });
  assert.throws(() => parseEfficiencyQuery(sp, "entities"), /only accepted by daily/);
});
check("machineKey only for operator detail", () => {
  const sp = new URLSearchParams({ area: "RING_1", entity: "machine", month: "2026-09", entityKey: "machine:x", machineKey: "machine:y" });
  assert.throws(() => parseEfficiencyQuery(sp, "daily"), /machineKey is only valid for operator/);
});
check("valid month resolves to full range (leap-aware)", () => {
  const q = parseEfficiencyQuery(new URLSearchParams({ area: "RING_1", entity: "machine", month: "2026-02" }), "entities");
  assert.deepEqual(resolvePeriod(q), { from: "2026-02-01", to: "2026-02-28" });
});

console.log("\n== entry validation (zod) ==");
check("ring: missing shift rejected", () => {
  const result = ringCreateSchema.safeParse({
    jobDescription: "P. PRESS 1", soNo: "SO-1", materialType: "SS", productName: 'RING OR 1"',
    size: '1"', class: "150", timeStart: "08:00", timeEnd: "16:00",
  });
  assert.ok(!result.success);
});
check("ring: NONE jobDescription forces notedJobdesc", () => {
  const result = ringCreateSchema.safeParse({
    jobDescription: NONE_OPTION, soNo: "SO-1", materialType: "SS", productName: 'RING OR 1"',
    size: '1"', class: "150", timeStart: "08:00", timeEnd: "16:00", shift: 1,
  });
  assert.ok(!result.success);
  assert.ok(result.error.issues.some((i) => i.path[0] === "notedJobdesc"));
});
check("ring: NONE thickness forces notedSizeOdId", () => {
  const result = ringCreateSchema.safeParse({
    jobDescription: "P. PRESS 1", soNo: "SO-1", materialType: "SS", productName: 'RING OR 1"',
    size: '1"', class: "150", thickness: NONE_OPTION, timeStart: "08:00", timeEnd: "16:00", shift: 1,
  });
  assert.ok(!result.success);
  assert.ok(result.error.issues.some((i) => i.path[0] === "notedSizeOdId"));
});
check("ring: time normalised to HH:MM", () => {
  const result = ringCreateSchema.safeParse({
    jobDescription: "P. PRESS 1", soNo: "SO-1", materialType: "SS", productName: 'RING OR 1"',
    size: '1"', class: "150", timeStart: "8.05", timeEnd: "16:00", shift: 2,
    thickness: "3 MM",
  });
  assert.ok(result.success);
  if (result.success) assert.equal(result.data.timeStart, "08:05");
});
check("ring: unknown field rejected (strict)", () => {
  const result = ringCreateSchema.safeParse({
    jobDescription: "P. PRESS 1", soNo: "SO-1", materialType: "SS", productName: "X",
    size: '1"', class: "150", timeStart: "08:00", timeEnd: "16:00", shift: 1, bogus: true,
  });
  assert.ok(!result.success);
});
check("djg: shift is NOT accepted", () => {
  const withShift = djgCreateSchema.safeParse({
    productName: "P", soNo: "SO-1", jobDescription: "P. PRESS 1", typeProduct: "TYPE A",
    timeStart: "08:00", timeEnd: "16:00", shift: 1,
  });
  assert.ok(!withShift.success, "DJG has no shift field");
});
check("djg: valid payload accepted (notes supplied)", () => {
  const result = djgCreateSchema.safeParse({
    productName: "P", soNo: "SO-1", jobDescription: "P. PRESS 1", typeProduct: "TYPE A",
    timeStart: "08:00", timeEnd: "16:00", fg: 10, rework: 1,
    thickness: "3 MM", metal: "SS304", filler: "GRAPHITE",
  });
  assert.ok(result.success);
});
check("djg: omitted thickness/metal force their notes", () => {
  const result = djgCreateSchema.safeParse({
    productName: "P", soNo: "SO-1", jobDescription: "P. PRESS 1", typeProduct: "TYPE A",
    timeStart: "08:00", timeEnd: "16:00", fg: 10, rework: 1,
  });
  assert.ok(!result.success);
  const paths = result.success ? [] : result.error.issues.map((i) => String(i.path[0]));
  assert.ok(paths.includes("notedSizeOdId"));
  assert.ok(paths.includes("materialNoted"));
});

if (process.exitCode !== 1) console.log(`\nAll ${passed} checks passed.\n`);
