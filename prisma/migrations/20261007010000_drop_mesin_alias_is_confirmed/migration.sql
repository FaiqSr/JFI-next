-- Drop the `is_confirmed` column from `cs_mesin_alias`.
--
-- The "Tabel Job Desc" master no longer exposes (or stores) a confirmation flag.
-- Nothing ever branched on this value: the KODE resolver only ignores rows with an
-- empty `nama_mc`, so dropping the column leaves resolution behaviour unchanged.

ALTER TABLE `cs_mesin_alias` DROP COLUMN `is_confirmed`;
