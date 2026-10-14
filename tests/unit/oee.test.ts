import { describe, expect, it } from "vitest";
import type { FlatRow } from "@/lib/lhp/efficiency";
import { aggregateOee, summarizeOee } from "@/lib/lhp/oee";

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
    // ST 0.1 × qty 1000 = 100 → performance 100/430.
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
    expect(row.availability).toBeCloseTo((450 - 50) / 450 * 100, 6);
    expect(row.performance).toBeCloseTo((0.1 * 1000) / 430 * 100, 6);
    expect(row.quality).toBeCloseTo(((1000 - 20) / 1000) * 100, 6);
    expect(row.oee).toBeCloseTo(
      ((450 - 50) / 450) * ((0.1 * 1000) / 430) * ((1000 - 20) / 1000) * 100,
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
        stMargin: null,
        shift: null,
      }),
    ]);

    expect(Number.isFinite(row.availability)).toBe(true);
    expect(Number.isFinite(row.performance)).toBe(true);
    expect(Number.isFinite(row.quality)).toBe(true);
    expect(Number.isFinite(row.oee)).toBe(true);
    // Loading Time still counts one shift when a row exists but has no shift.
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
      flatRow({ machineKey: "machine:a", date: "2026-10-01", shift: 1 }),
      flatRow({ machineKey: "machine:a", date: "2026-10-01", shift: 2 }),
      flatRow({ machineKey: "machine:a", date: "2026-10-02", shift: 1 }),
    ];

    const [row] = aggregateOee(rows);
    expect(row.shiftCount).toBe(3);
    expect(row.loadingTime).toBe(455 * 3);
  });

  it("groups rows per machine and sums H into the scrap total", () => {
    const rows = [
      flatRow({ machineKey: "machine:a", machineName: "MESIN A", reject: 5, rework: 3 }),
      flatRow({ machineKey: "machine:b", machineName: "MESIN B", reject: 2, rework: 0 }),
    ];

    const out = aggregateOee(rows);
    expect(out.map((r) => r.machine)).toEqual(["MESIN A", "MESIN B"]);
    expect(out[0].totalScrap).toBe(8);
    expect(out[1].totalScrap).toBe(2);
  });

  it("summarizes all rows into a single totals object", () => {
    const rows = [
      flatRow({ machineKey: "machine:a", reject: 5, rework: 1 }),
      flatRow({ machineKey: "machine:b", reject: 2, rework: 1 }),
    ];

    const summary = summarizeOee(rows);
    expect(summary.reject).toBe(7);
    expect(summary.rework).toBe(2);
    expect(summary.totalScrap).toBe(9);
    expect("machineKey" in summary).toBe(false);
  });
});
