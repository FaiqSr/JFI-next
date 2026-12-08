import { describe, expect, it } from "vitest";
import type { FlatRow } from "@/lib/lhp/efficiency";
import { aggregateOee, aggregateOeeHistory, summarizeOee } from "@/lib/lhp/oee";

/** Builds a `FlatRow` with sensible defaults; override what each test needs. */
function flatRow(overrides: Partial<FlatRow> = {}): FlatRow {
  return {
    date: "2026-10-01",
    operatorKey: "operator:id:1",
    operatorId: 1,
    operatorName: "Budi",
    machineKey: "machine:a",
    machineName: "MESIN A",
    workMinutes: 480,
    a: 0,
    b: 0,
    c: 0,
    d: 0,
    e: 0,
    f: 0,
    totalStop: 0,
    productionMinutes: 480,
    quantity: 100,
    reject: 0,
    rework: 0,
    shift: 1,
    stMargin: null,
    productivity: 0,
    efficiency: 0,
    ...overrides,
  };
}

describe("OEE aggregation", () => {
  it("derives the four ratios from a full row", () => {
    // Loading 455 − 5 (E) = 450; total stop A–F = 50; operating = 480 − 50 = 430.
    // Total count = 1000 + 20; ST 0.1 × 1020 / operating time.
    const rows = [
      flatRow({
        a: 10, b: 10, c: 10, d: 10, e: 5, f: 5,
        totalStop: 50,
        productionMinutes: 430,
        workMinutes: 480,
        quantity: 1000,
        reject: 20,
        stMargin: 0.1,
      }),
    ];

    const [row] = aggregateOee(rows);
    expect(row.loadingTime).toBe(450);
    expect(row.operatingTime).toBe(430);
    expect(row.totalStop).toBe(50);
    expect(row.availability).toBeCloseTo(430 / 450 * 100, 6);
    expect(row.performance).toBeCloseTo((0.1 * 1020) / 430 * 100, 6);
    expect(row.quality).toBeCloseTo((1000 / 1020) * 100, 6);
    expect(row.oee).toBeCloseTo(
      (430 / 450) * ((0.1 * 1020) / 430) * (1000 / 1020) * 100,
      6,
    );
  });

  it("guards every division against a zero denominator", () => {
    const [row] = aggregateOee([
      flatRow({
        workMinutes: 0,
        totalStop: 0,
        productionMinutes: 0,
        quantity: 0,
        reject: 0,
        stMargin: 0.1,
        shift: null,
      }),
    ]);

    expect(Number.isFinite(row.availability)).toBe(true);
    expect(Number.isFinite(row.performance)).toBe(true);
    expect(Number.isFinite(row.quality)).toBe(true);
    expect(Number.isFinite(row.oee)).toBe(true);
    expect(row.loadingTime).toBe(455);
    expect(row.quality).toBe(0);
  });

  it("weighs Standard Cycle Time by quantity", () => {
    const rows = [
      flatRow({ machineKey: "machine:a", quantity: 100, stMargin: 0.2 }),
      flatRow({ machineKey: "machine:a", quantity: 300, stMargin: 0.4 }),
    ];

    const [row] = aggregateOee(rows);
    // (0.2×100 + 0.4×300) / 400 = 0.35
    expect(row.standardCycleTime).toBeCloseTo(0.35, 6);
  });

  it("counts unique shift-days for Loading Time", () => {
    const rows = [
      flatRow({ machineKey: "machine:a", date: "2026-10-01", shift: 1, stMargin: 0.2 }),
      flatRow({ machineKey: "machine:a", date: "2026-10-01", shift: 2, stMargin: 0.2 }),
      flatRow({ machineKey: "machine:a", date: "2026-10-02", shift: 1, stMargin: 0.2 }),
    ];

    const [row] = aggregateOee(rows);
    expect(row.shiftCount).toBe(3);
    expect(row.loadingTime).toBe(455 * 3);
  });

  it("groups rows per machine and sums H into the scrap total", () => {
    const rows = [
      flatRow({ machineKey: "machine:a", machineName: "MESIN A", reject: 5, rework: 3, stMargin: 0.2 }),
      flatRow({ machineKey: "machine:b", machineName: "MESIN B", reject: 2, rework: 0, stMargin: 0.2 }),
    ];

    const out = aggregateOee(rows);
    expect(out.map((r) => r.machine)).toEqual(["MESIN A", "MESIN B"]);
    expect(out[0].totalScrap).toBe(8);
    expect(out[1].totalScrap).toBe(2);
  });

  it("summarizes all rows into a single totals object", () => {
    const rows = [
      flatRow({ machineKey: "machine:a", reject: 5, rework: 1, stMargin: 0.2 }),
      flatRow({ machineKey: "machine:b", reject: 2, rework: 1, stMargin: 0.2 }),
    ];

    const summary = summarizeOee(rows);
    expect(summary.reject).toBe(7);
    expect(summary.rework).toBe(2);
    expect(summary.totalScrap).toBe(9);
    expect("machineKey" in summary).toBe(false);
  });

  it("excludes rows without a resolved machine from OEE rows and summary", () => {
    const rows = [
      flatRow({ machineKey: "machine:a", machineName: "MESIN A", stMargin: 0.2 }),
      flatRow({ machineKey: "machine:unknown", machineName: null, stMargin: null, totalStop: 900 }),
    ];

    rows[0].stMargin = 0.2;
    expect(aggregateOee(rows).map((row) => row.machine)).toEqual(["MESIN A"]);
    const summary = summarizeOee(rows);
    expect(summary.totalStop).toBe(0);
    expect(summary.qtyProceed).toBe(100);
  });

  it("excludes a named machine with no standard cycle time", () => {
    const row = flatRow({ machineName: "MESIN TANPA ST", stMargin: null, totalStop: 900 });
    expect(aggregateOee([row])).toEqual([]);
    expect(summarizeOee([row]).totalStop).toBe(0);
  });

  it("aggregates 12 monthly OEE history points with 0 for empty months and supports machine search", () => {
    const rows = [
      flatRow({ date: "2027-01-15", machineName: "CNC-01", stMargin: 0.5, quantity: 100, productionMinutes: 400 }),
      flatRow({ date: "2027-12-08", machineName: "CNC-02", stMargin: 0.5, quantity: 80, productionMinutes: 380 }),
      flatRow({ date: "2026-12-01", machineName: "CNC-01", stMargin: 0.5, quantity: 50, productionMinutes: 200 }),
    ];

    const fullYear = aggregateOeeHistory(rows, 2027);
    expect(fullYear).toHaveLength(12);
    expect(fullYear[0].month).toBe("2027-01");
    expect(fullYear[0].sourceCount).toBe(1);
    expect(fullYear[0].oee).toBeGreaterThan(0);
    expect(fullYear[5].month).toBe("2027-06");
    expect(fullYear[5].oee).toBe(0);
    expect(fullYear[5].sourceCount).toBe(0);
    expect(fullYear[11].month).toBe("2027-12");
    expect(fullYear[11].sourceCount).toBe(1);

    const filtered = aggregateOeeHistory(rows, 2027, "cnc-01");
    expect(filtered[0].sourceCount).toBe(1);
    expect(filtered[11].sourceCount).toBe(0);
    expect(filtered[11].oee).toBe(0);
  });
});
