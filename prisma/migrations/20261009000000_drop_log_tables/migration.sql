-- Drop the database-backed logging tables.
-- Logging now relies on Next.js' default console output instead of persisting
-- API/error/audit rows, so these tables (and any stored data) are removed.

DROP TABLE IF EXISTS "tbl_api_logs";
DROP TABLE IF EXISTS "tbl_error_logs";
DROP TABLE IF EXISTS "tbl_audit_logs";
