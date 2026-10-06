-- Drop the operational columns `source` and `is_active` from `cs_kode_lhp`.
--
-- The "Tabel Effisien" master no longer exposes (or stores) a data source or an
-- active flag: every KODE row is active and no seed-marker rows exist anymore.
-- The hidden `seed_meta` marker rows are removed here as well, because without a
-- `source` column they could no longer be told apart from real master rows.

DELETE FROM `cs_kode_lhp` WHERE `area` IN ('__SEED__', '__SEED_AL_');

ALTER TABLE `cs_kode_lhp` DROP COLUMN `source`, DROP COLUMN `is_active`;
