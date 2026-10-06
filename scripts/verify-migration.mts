/**
 * Data-fidelity verification: legacy MySQL -> Neon Postgres.
 *
 * For every table it compares:
 *   1. row counts
 *   2. the exact stored instant per timestamp column (MySQL read at +00:00 vs PG)
 *   3. the wire rendering (Jakarta wall clock) — the value the API actually returns
 */
import "dotenv/config";
import m from "mariadb";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const mysql = await m.createConnection({
  host: "127.0.0.1", port: 3307, user: "root", password: undefined,
  database: "jfi_db", dateStrings: true, connectTimeout: 15000,
});
await mysql.query("SET time_zone = '+00:00'");
const pg = new PrismaClient({ adapter: new PrismaPg(process.env.DATABASE_URL as string) });

const TABLES = ["roles","permissions","users","role_permissions","user_permission_overrides","cs_kode_lhp","cs_mesin_alias","tbl_ring_satu","tbl_ring_dua","tbl_ring_tiga","tbl_djg","tbl_se","tbl_gnm","tbl_api_logs","tbl_error_logs","tbl_audit_logs"];
const TZ_OFFSET_MS = 7 * 3600 * 1000;
const wire = (d: Date) => new Date(d.getTime() + TZ_OFFSET_MS).toISOString();

type Row = Record<string, unknown>;

let failures = 0;
let totalRows = 0;

for (const t of TABLES) {
  const cols = (await mysql.query(
    `SELECT COLUMN_NAME name, DATA_TYPE dt FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='jfi_db' AND TABLE_NAME=? ORDER BY ORDINAL_POSITION`, [t]
  )) as { name: string; dt: string }[];
  const tsCols = cols.filter((c) => c.dt === "timestamp" || c.dt === "datetime").map((c) => c.name);
  const timeCols = cols.filter((c) => c.dt === "time").map((c) => c.name);

  const myRows = (await mysql.query(`SELECT * FROM \`${t}\``)) as Row[];
  const pgRows = (await pg.$queryRawUnsafe(`SELECT * FROM "${t}"`)) as Row[];

  const issues: string[] = [];
  if (myRows.length !== pgRows.length) issues.push(`count ${myRows.length} != ${pgRows.length}`);

  // Compare timestamps row-by-row via a stable key ordering (sort by all values as text).
  const sortKey = (r: Row) => JSON.stringify(Object.keys(r).sort().map((k) => (r[k] instanceof Date ? r[k].toISOString() : String(r[k]))));
  const mySorted = [...myRows].map((r) => ({ r, k: sortKey(r) })).sort((a, b) => a.k.localeCompare(b.k)).map((x) => x.r);
  const pgSorted = [...pgRows].map((r) => ({ r, k: sortKey(r) })).sort((a, b) => a.k.localeCompare(b.k)).map((x) => x.r);

  let tsChecked = 0, tsBad = 0, timeBad = 0;
  const n = Math.min(mySorted.length, pgSorted.length);
  for (let i = 0; i < n; i++) {
    for (const c of tsCols) {
      const raw = mySorted[i][c];
      if (raw === null || raw === undefined) continue;
      const expected = new Date(`${String(raw).replace(" ", "T")}Z`);
      const actual = pgSorted[i][c];
      tsChecked++;
      if (!(actual instanceof Date) || actual.getTime() !== expected.getTime()) {
        tsBad++;
        if (tsBad <= 3) issues.push(`${c}: my=${String(raw)} expected=${expected.toISOString()} actual=${actual instanceof Date ? actual.toISOString() : actual}`);
      }
    }
    for (const c of timeCols) {
      const raw = mySorted[i][c];
      if (raw === null || raw === undefined) continue;
      const actual = pgSorted[i][c];
      const actualHHMM = actual instanceof Date ? actual.toISOString().slice(11, 16) : String(actual).slice(0, 5);
      const expectedHHMM = String(raw).slice(0, 5);
      if (actualHHMM !== expectedHHMM) {
        timeBad++;
        if (timeBad <= 3) issues.push(`time ${c}: my=${expectedHHMM} actual=${actualHHMM}`);
      }
    }
  }
  if (tsBad) issues.push(`${tsBad}/${tsChecked} timestamp mismatches`);
  if (timeBad) issues.push(`${timeBad} time mismatches`);

  totalRows += myRows.length;
  const ok = issues.length === 0;
  if (!ok) failures++;
  console.log(`${ok ? "OK  " : "FAIL"} ${t.padEnd(26)} rows=${myRows.length} ts_checked=${tsChecked} ts_cols=[${tsCols.join(",")}]${ok ? "" : "\n     " + issues.slice(0, 5).join("\n     ")}`);
}

// Spot-check the exact wire value the API returns for a few known rows.
console.log("\n--- wire spot checks (Jakarta wall clock, must match legacy) ---");
const spot: [string, number, string][] = [
  ["users", 1, "created_at"],
  ["tbl_se", 1, "created_at"],
  ["tbl_ring_tiga", 1, "created_at"],
];
for (const [t, id, col] of spot) {
  const my = (await mysql.query(`SELECT \`${col}\` v FROM \`${t}\` WHERE id=?`, [id]))[0] as { v: unknown };
  const pgr = (await pg.$queryRawUnsafe(`SELECT "${col}" v FROM "${t}" WHERE id=${id}`)) as { v: Date }[];
  const expectedWire = wire(new Date(`${String(my.v).replace(" ", "T")}Z`));
  const actualWire = wire(pgr[0].v);
  const match = expectedWire === actualWire;
  if (!match) failures++;
  console.log(`${match ? "OK  " : "FAIL"} ${t}#${id}.${col}: legacyWire=${expectedWire} newWire=${actualWire}`);
}

console.log(`\nTotal rows compared: ${totalRows}`);
console.log(failures === 0 ? "\n✅ ALL CHECKS PASSED" : `\n❌ ${failures} table(s)/check(s) FAILED`);

await mysql.end();
await pg.$disconnect();
process.exit(failures === 0 ? 0 : 1);
