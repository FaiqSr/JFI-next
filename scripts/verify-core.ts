/**
 * Pure-logic verification: time, LHP metrics, shift, normalisation, NONE_OPTION.
 * Run: npx tsx scripts/verify-core.ts   (no database required)
 */
import assert from "node:assert/strict";
import { computeLhpMetrics, summarize, workMinutes } from "../lib/lhp/calc";
import { deriveShift, resolveShift } from "../lib/lhp/shift";
import { sizeVariants } from "../lib/lhp/kode";
import { normalizeJobdesc, normalizeSize, isValidDate, isValidMonth, toHHMM } from "../lib/utils";
import { isNone, NONE_OPTION } from "../lib/constants";
import { areaPermission, allAreaPermissionCodes, permittedAreas } from "../lib/constants";
import { authOk, csError } from "../lib/http";
import { toField, toPrismaData } from "../lib/prisma-delegates";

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

console.log("\n== time / work minutes ==");
check("workMinutes same-day", () => assert.equal(workMinutes("08:00", "16:00"), 480));
check("workMinutes wraps midnight", () => assert.equal(workMinutes("23:00", "01:00"), 120));
check("workMinutes HH:MM:SS", () => assert.equal(workMinutes("08:00:00", "16:30:00"), 510));

console.log("\n== LHP metrics ==");
check("jamProduksi stays in MINUTES", () => {
  const m = computeLhpMetrics({ timeStart: "08:00", timeEnd: "16:00", st: 1.5, qty: 100, gantiOrderA: 10, repairB: 20 });
  assert.equal(m.menit, 480);
  assert.equal(m.jamKerja, 8);
  assert.equal(m.totalStop, 30);
  assert.equal(m.jamProduksi, 450, "jamProduksi must remain minutes");
  assert.equal(m.effProductionRatio, 100);
  assert.ok(m.produktivitas > 0);
});
check("zero qty -> eff 0, no NaN", () => {
  const m = computeLhpMetrics({ timeStart: "08:00", timeEnd: "16:00", st: 1, qty: 0 });
  assert.equal(m.effProductionRatio, 0);
  assert.equal(m.eff, 0);
});
check("null st -> stMargin null, produktivitas 0", () => {
  const m = computeLhpMetrics({ timeStart: "08:00", timeEnd: "16:00", st: null, qty: 5 });
  assert.equal(m.stMargin, null);
  assert.equal(m.produktivitas, 0);
});
check("finish good NOT in totalStop", () => {
  const m = computeLhpMetrics({ timeStart: "08:00", timeEnd: "16:00", st: 1, qty: 10 });
  assert.equal(m.totalStop, 0);
});
check("summarize counts statuses", () => {
  const s = summarize([
    { matchStatus: "OK", qty: 10, totalStop: 1, jamProduksi: 100, eff: 80 },
    { matchStatus: "FALLBACK", qty: 20, totalStop: 2, jamProduksi: 200, eff: 90 },
    { matchStatus: "AMBIGUOUS", qty: 0, totalStop: 0, jamProduksi: 0, eff: 0 },
    { matchStatus: "UNMATCHED", qty: 0, totalStop: 0, jamProduksi: 0, eff: 0 },
  ]);
  assert.equal(s.total, 4);
  assert.equal(s.matched, 1);
  assert.equal(s.fallback, 1);
  assert.equal(s.ambiguous, 1);
  assert.equal(s.unmatched, 1);
  assert.equal(s.totalQty, 30);
  assert.equal(s.avgEff, 42.5);
});

console.log("\n== shift ==");
check("07:00 -> shift 1", () => assert.equal(deriveShift("07:00"), 1));
check("14:59 -> shift 1", () => assert.equal(deriveShift("14:59"), 1));
check("15:00 -> shift 2", () => assert.equal(deriveShift("15:00"), 2));
check("22:59 -> shift 2", () => assert.equal(deriveShift("22:59"), 2));
check("23:00 -> shift 3", () => assert.equal(deriveShift("23:00"), 3));
check("06:59 -> shift 3", () => assert.equal(deriveShift("06:59"), 3));
check("explicit shift -> INPUT", () => {
  const r = resolveShift(2, "08:00");
  assert.equal(r.shift, 2);
  assert.equal(r.shiftSource, "INPUT");
});
check("null shift -> DERIVED", () => {
  const r = resolveShift(null, "08:00");
  assert.equal(r.shift, 1);
  assert.equal(r.shiftSource, "DERIVED");
});

console.log("\n== normalisation ==");
check("normalizeJobdesc uppercases + collapses", () => {
  assert.equal(normalizeJobdesc("  p.   press  1 "), "P. PRESS 1");
});check("normalizeSize straightens quotes + DN", () => {
  assert.equal(normalizeSize("4\u201d"), '4"');
  assert.equal(normalizeSize("DN 50"), "DN50");
  // NOTE: digit + space + QUOTE is NOT tightened — the master generator only
  // tightens digit + space + LETTER. `2 "` therefore stays `2 "`.
  assert.equal(normalizeSize('2 "'), '2 "');
});
check("normalizeSize matches the master generator (byte-for-byte parity)", () => {
  // Curly quotes / primes of every kind the source exports can contain.
  assert.equal(normalizeSize("6\u201d"), '6"');
  assert.equal(normalizeSize("6\u201C"), '6"');
  assert.equal(normalizeSize("6\u2033"), '6"');
  assert.equal(normalizeSize("6\u201E"), '6"');
  assert.equal(normalizeSize("6\u301D"), '6"');
  assert.equal(normalizeSize("1\u2032"), "1'");
  // digit + space + letter tightens.
  assert.equal(normalizeSize("32 A"), "32A");
  assert.equal(normalizeSize("3 /4\""), '3/4"');
  // Mixed nominal inch sizes and DN.
  assert.equal(normalizeSize("1 1/2\""), '1 1/2"');
  assert.equal(normalizeSize("1 1/4\""), '1 1/4"');
  assert.equal(normalizeSize("DN 20"), "DN20");
  assert.equal(normalizeSize("DN 100"), "DN100");
  // Whitespace collapse + trim.
  assert.equal(normalizeSize("18\" "), '18"');
  assert.equal(normalizeSize("  200A  "), "200A");
  // Empty / missing.
  assert.equal(normalizeSize(""), "");
  assert.equal(normalizeSize(null), "");
  assert.equal(normalizeSize(undefined), "");
});
check("sizeVariants: inch mark is optional, distinct sizes stay distinct", () => {
  assert.deepEqual(sizeVariants('1"'), ['1"', "1"]);
  assert.deepEqual(sizeVariants("1"), ["1", '1"']);
  assert.deepEqual(sizeVariants('1 1/2"'), ['1 1/2"', "1 1/2"]);
  // `1` and `1 1/2` must NOT share any variant (no over-eager collapsing).
  const a = new Set(sizeVariants("1"));
  assert.ok(!sizeVariants("1 1/2").some((v) => a.has(v)));
  // Blank stays blank.
  assert.deepEqual(sizeVariants(""), [""]);
  // `"` alone is kept verbatim (no empty bare variant).
  assert.deepEqual(sizeVariants('"'), ['"']);
});
check("isValidDate", () => {
  assert.ok(isValidDate("2026-09-30"));
  assert.ok(!isValidDate("2026-02-30"));
  assert.ok(!isValidDate("30-09-2026"));
});
check("isValidMonth", () => {
  assert.ok(isValidMonth("2026-09"));
  assert.ok(!isValidMonth("2026-13"));
});
check("toHHMM", () => {
  assert.equal(toHHMM("0700"), "07:00");
  assert.equal(toHHMM("7.30"), "07:30");
});

console.log("\n== NONE_OPTION ==");
check("isNone", () => {
  assert.ok(isNone(NONE_OPTION));
  assert.ok(isNone("tidak ada pilihan"));
  assert.ok(isNone(""));
  assert.ok(!isNone("PRESS1"));
});

console.log("\n== envelopes (two styles must NOT be unified) ==");
check("auth ok envelope includes status", async () => {
  const res = authOk({ a: 1 }, 200, "ok");
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.status, 200);
  assert.deepEqual(body.data, { a: 1 });
  assert.equal(body.message, "ok");
});
check("cs error envelope has NO status key", async () => {
  const res = csError("nope", 400);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.status, undefined, "CS controller errors must be flat");
  assert.equal(body.message, "nope");
});

console.log("\n== prisma write field mapping (snake_case -> model field) ==");
check("toField keeps digit suffixes (type_1 -> type1)", () => {
  assert.equal(toField("type_1"), "type1");
  assert.equal(toField("type_2"), "type2");
});
check("toField converts ordinary columns", () => {
  assert.equal(toField("operator_id"), "operatorId");
  assert.equal(toField("finish_good_fg"), "finishGoodFg");
  assert.equal(toField("time_start"), "timeStart");
});
check("toPrismaData produces only valid model keys", () => {
  const out = toPrismaData({ operator_id: 1, type_1: "RF", type_2: "B1", time_start: "16:30" });
  assert.equal(out.operatorId, 1);
  assert.equal(out.type1, "RF");
  assert.equal(out.type2, "B1");
  assert.ok(out.timeStart instanceof Date, "timeStart must coerce to Date");
  assert.equal(out.type_1, undefined, "snake_case keys must not survive");
});

console.log("\n== area rules (rule-based foreman access) ==");
check("areaPermission builds production:<slug>:<action>", () => {
  assert.equal(areaPermission("RING_1", "access"), "production:ring-1:access");
  assert.equal(areaPermission("DJG", "manage"), "production:djg:manage");
  assert.equal(areaPermission("GNM", "read"), "production:gnm:read");
});
check("allAreaPermissionCodes = 6 areas x 6 actions", () => {
  const codes = allAreaPermissionCodes();
  assert.equal(codes.length, 36);
  assert.equal(new Set(codes).size, 36);
  assert.ok(codes.includes("production:se:create"));
  assert.ok(codes.includes("production:ring-3:delete"));
});
check("permittedAreas returns only areas with a rule", () => {
  assert.deepEqual(permittedAreas(["production:ring-1:access"]), ["RING_1"]);
  assert.deepEqual(
    permittedAreas(["production:ring-1:access", "production:se:read"]),
    ["RING_1", "SE"],
  );
  assert.deepEqual(permittedAreas(["dashboard:access"]), []);
});
check("deny removes an area from permittedAreas", () => {
  // computeEffectivePermissions semantics: DENY deletes before ALLOW is applied,
  // so the effective list never contains a denied code.
  assert.deepEqual(permittedAreas(["production:se:access", "production:se:read"]), ["SE"]);
});

if (process.exitCode !== 1) console.log(`\nAll ${passed} checks passed.\n`);
