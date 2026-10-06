# Legacy MySQL → Postgres migration scripts (archived)

These one-off scripts performed the original data migration from the local
MySQL/MariaDB `jfi_db` (port 3307) into Neon Postgres, and verified row-for-row
fidelity. They have already been run — all 5,764 production rows are migrated
and verified.

They are kept for reference only and are **excluded from TypeScript
compilation** (see `tsconfig.json` → `exclude`) because they import the
`mariadb` driver, which is no longer a dependency of this app (it now uses
`@prisma/adapter-pg` + `pg`). Running them requires installing `mariadb`
separately and a reachable MySQL source.

- `migrate-mysql-to-postgres.mts` — reads `MYSQL_SOURCE_URL` + `DATABASE_URL`,
  converts MySQL timestamps to Asia/Jakarta-derived UTC instants, and inserts
  every row.
- `verify-migration.mts` — per-table row counts + exact instant comparison.
