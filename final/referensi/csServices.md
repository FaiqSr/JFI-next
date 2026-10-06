# csServices — Referensi Migrasi (API Produksi + LHP)

> **Sumber kebenaran** untuk menulis ulang backend `csServices` di Next.js.
> Repo sumber: `JFI-Backend/csServices` (submodule `FaiqSr/JFI-CS-SERVICE`).
> Dokumen ini ditulis dari pembacaan langsung kode sumber + `docs/openapi.yml`.
> Bahasa: Indonesia. Format: Markdown.

---

## 0. Ringkasan & Konteks

`csServices` adalah service Express 5 + TypeScript (strict) + MySQL + zod yang melayani:

1. **Production entry** — pencatatan produksi "flat" (satu record per worksheet, **tanpa** relasi CS/SO) untuk 6 modul: Ring 1/2/3 (`tbl_ring_satu`/`tbl_ring_dua`/`tbl_ring_tiga`), DJG (`tbl_djg`), SE (`tbl_se`), GNM/Gasket Non Metal (`tbl_gnm`).
2. **LHP (Laporan Hasil Produksi)** — laporan per area produksi (`RING_1`/`RING_2`/`RING_3`/`SE`) dengan enrichment KODE master + metrik terhitung, plus laporan **efficiency** (entities/daily/recap).
3. **LHP plant masters** — CRUD master KODE (`cs_kode_lhp`) dan mesin alias (`cs_mesin_alias`).
4. **Dashboard & logs** — statistik agregat, dump semua modul, dan pembacaan log API/error/audit.

### 0.1 Fakta arsitektur penting

| Aspek | Nilai |
|---|---|
| Runtime | Node.js, Express **5** (`^5.1.0`), TypeScript strict |
| Database | **MySQL 8** (`cs_db`), diakses via **Prisma 7** + `@prisma/adapter-mariadb` (raw SQL) dan `mysql2` (pool, hanya skrip CLI/migrate) |
| Validasi | **zod 3** (schema DTO + query) |
| Auth | JWT Bearer, verifikasi dengan `JWT_ACCESS_SECRET` bersama (dibuat auth-backend) |
| Port default | `3002` |
| Base path eksternal | **`/api/cs`** (dipasang nginx). Internal service: `/produksi/*`. `GET /health` dilayani di root service, **tidak** diproksikan di bawah `/api/cs` |
| Migrasi | `src/db/migrate.ts` adalah **satu-satunya** sumber DDL. Dijalankan otomatis **setiap boot** (`ensureDatabase → checkDbConnection → runMigrations → listen`). `prisma/schema.prisma` **client-only** (tidak ada file migrasi Prisma) |
| Rate limit | `express-rate-limit`: global per-IP **300 req/menit**, heavy per-IP **30 req/menit** |

### 0.2 Lapisan arsitektur

```
route → controller → service → repo
                 ↑ zod DTO/query (lib/validation)
```

- `route/` — definisi path + middleware guard.
- `controller/` — parse query/body, panggil service, bentuk response.
- `service/` — logika domain (create/list/update/delete, LHP build, efisiensi).
- `repo/` — query Prisma raw (`$queryRaw`/`$executeRaw`); nama tabel/kolom **selalu literal** dari peta internal, **tidak pernah** dari input user.
- `lib/validation/` — schema zod.
- `dto/` — tipe wire (request/response).

### 0.3 Bootstrap (`src/index.ts`)

```
ensureDatabase()          // CREATE DATABASE IF NOT EXISTS cs_db
  → checkDbConnection()   // SELECT 1
  → runMigrations()       // DDL idempotent + seed
  → app.listen(PORT)
```

Graceful shutdown pada `SIGTERM`/`SIGINT`: tutup server, `disconnectPrisma()`, `closePool()`.

---

## 1. Struktur Database (MySQL)

Database: **`cs_db`**, charset `utf8mb4`, collation `utf8mb4_unicode_ci` (dibuat oleh `ensureDatabase()` dengan `CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`).

### 1.1 Ringkasan tabel

`src/db/migrate.ts` membuat **11 tabel**:

| # | Tabel | Kelompok | Keterangan singkat |
|---|---|---|---|
| 1 | `tbl_ring_satu` | Production entry | Ring 1 |
| 2 | `tbl_ring_dua` | Production entry | Ring 2 |
| 3 | `tbl_ring_tiga` | Production entry | Ring 3 |
| 4 | `tbl_djg` | Production entry | Double Jacket Gasket |
| 5 | `tbl_se` | Production entry | Sealing Element |
| 6 | `tbl_gnm` | Production entry | Gasket Non Metal |
| 7 | `tbl_api_logs` | Log | Log request API |
| 8 | `tbl_error_logs` | Log | Log error aplikasi |
| 9 | `tbl_audit_logs` | Log | Log audit (INSERT/UPDATE/DELETE) |
| 10 | `cs_kode_lhp` | LHP master | Master KODE tanaman (plant master) |
| 11 | `cs_mesin_alias` | LHP master | Peta alias job description → grup mesin |

**8 tabel lama di-drop** (workflow CS/SO yang sudah dihapus): `cs_task_workers`, `cs_workflow_events`, `cs_tasks`, `cs_emergency_orders`, `cs_work_orders`, `cs_lines`, `cs_batches`, `cs_documents`.

Tidak ada foreign key DB-level di seluruh skema. Relasi ke user (auth-backend) hanya snapshot kolom `operator_id` (bukan FK).

---

### 1.2 Tabel production entry

Enam tabel entry. Ring 1/2/3 **identik kolomnya** (setelah riwayat migrasi PG lama disatukan). Semua id `INT NOT NULL AUTO_INCREMENT` **signed** (bukan UNSIGNED — lihat §1.6). `time_start`/`time_end` bertipe `TIME` (jam-of-day); `created_at` menyimpan **tanggal** input.

#### 1.2.1 `tbl_ring_satu` (Ring 1)

`ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `nama_operator` | `VARCHAR(255)` | NOT NULL | — | Snapshot nama operator (di-rewrite ke full_name terkini saat dibaca) |
| `job_description` | `TEXT` | NOT NULL | — | Job description bebas teks |
| `noted_jobdesc` | `TEXT` | NULL | NULL | Catatan bila job description "Tidak Ada Pilihan" |
| `so_no` | `VARCHAR(255)` | NOT NULL | — | Nomor SO |
| `material_type` | `VARCHAR(255)` | NOT NULL | — | Tipe material |
| `product_name` | `VARCHAR(255)` | NOT NULL | — | Nama produk (sumber fallback OR/IR) |
| `size` | `VARCHAR(255)` | NOT NULL | — | Ukuran bebas teks (dinormalisasi saat match) |
| `class` | `VARCHAR(255)` | NOT NULL | — | Class |
| `thickness` | `VARCHAR(255)` | NULL | NULL | Ketebalan |
| `noted_size_od_id` | `TEXT` | NULL | NULL | Catatan size bila thickness "Tidak Ada Pilihan" |
| `time_start` | `TIME` | NOT NULL | — | Jam mulai |
| `time_end` | `TIME` | NOT NULL | — | Jam selesai |
| `time_note` | `TEXT` | NULL | NULL | Keterangan waktu |
| `ganti_order_a` | `INT` | NULL | NULL | Stop A: ganti order (menit) |
| `repair_b` | `INT` | NULL | NULL | Stop B: repair (menit) |
| `material_tunggu_c` | `INT` | NULL | NULL | Stop C: material tunggu (menit) |
| `operator_d` | `INT` | NULL | NULL | Stop D: operator (menit) |
| `maintenance_e` | `INT` | NULL | NULL | Stop E: maintenance (menit) |
| `checking_f` | `INT` | NULL | NULL | Stop F: checking (menit) |
| `finish_good_fg` | `INT` | NULL | NULL | Jumlah finish good (qty) |
| `reject` | `INT` | NULL | NULL | Qty reject (kolom baru LHP) |
| `shift` | `TINYINT` | NULL | NULL | Shift operator 1..3 (kolom baru; input baru hanya 1..2) |
| `material_noted` | `TEXT` | NULL | NULL | Catatan material |
| `operator_id` | `INT` | NULL | NULL | Snapshot id user auth-backend (pembuat) |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | Tanggal/waktu input |

Index: `PRIMARY KEY (id)`, `KEY idx_tbl_ring_satu_operator_id (operator_id)`, `KEY idx_tbl_ring_satu_created_at (created_at)`.

#### 1.2.2 `tbl_ring_dua` (Ring 2)

Struktur **identik** dengan `tbl_ring_satu` (kolom, tipe, nullability, default, PK sama). Index: `PRIMARY KEY (id)`, `KEY idx_tbl_ring_dua_operator_id (operator_id)`, `KEY idx_tbl_ring_dua_created_at (created_at)`.

#### 1.2.3 `tbl_ring_tiga` (Ring 3)

Struktur **identik** dengan `tbl_ring_satu`. Satu-satunya perbedaan: urutan kolom `product_name` dan `material_type` tertukar (tidak relevan secara fungsional). Index: `PRIMARY KEY (id)`, `KEY idx_tbl_ring_tiga_operator_id (operator_id)`, `KEY idx_tbl_ring_tiga_created_at (created_at)`.

#### 1.2.4 `tbl_djg` (Double Jacket Gasket)

`ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `nama_operator` | `VARCHAR(255)` | NOT NULL | — | Snapshot nama operator |
| `product_name` | `VARCHAR(255)` | NOT NULL | — | Nama produk |
| `so_no` | `VARCHAR(255)` | NOT NULL | — | Nomor SO |
| `job_description` | `TEXT` | NOT NULL | — | Job description |
| `type_product` | `VARCHAR(255)` | NOT NULL | — | Tipe produk |
| `inner_diameter` | `VARCHAR(255)` | NULL | NULL | Diameter dalam |
| `outer_diameter` | `VARCHAR(255)` | NULL | NULL | Diameter luar |
| `thickness` | `VARCHAR(255)` | NULL | NULL | Ketebalan |
| `time_start` | `TIME` | NOT NULL | — | Jam mulai |
| `time_end` | `TIME` | NOT NULL | — | Jam selesai |
| `time_note` | `TEXT` | NULL | NULL | Keterangan waktu |
| `fg` | `INT` | NULL | NULL | Finish good (kolom FG khusus DJG) |
| `metal` | `VARCHAR(255)` | NULL | NULL | Material metal |
| `filler` | `VARCHAR(255)` | NULL | NULL | Filler |
| `rework` | `INT` | NULL | NULL | Qty rework |
| `noted_jobdesc` | `TEXT` | NULL | NULL | Catatan job description |
| `noted_size_od_id` | `TEXT` | NULL | NULL | Catatan size |
| `material_noted` | `TEXT` | NULL | NULL | Catatan material |
| `operator_id` | `INT` | NULL | NULL | Snapshot id user pembuat |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | Waktu input |

Index: `PRIMARY KEY (id)`, `KEY idx_tbl_djg_operator_id (operator_id)`, `KEY idx_tbl_djg_created_at (created_at)`.

> **Catatan**: DJG **tidak** punya kolom `size`, `class`, `reject`, `shift`, maupun kolom stop A–F. Karena itu DJG **tidak ikut** LHP report (yang butuh size/shift/stop).

#### 1.2.5 `tbl_se` (Sealing Element)

`ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `nama_operator` | `VARCHAR(255)` | NOT NULL | — | Snapshot nama operator |
| `so_no` | `VARCHAR(255)` | NOT NULL | — | Nomor SO |
| `job_description` | `TEXT` | NOT NULL | — | Job description |
| `size` | `VARCHAR(255)` | NOT NULL | — | Ukuran |
| `class` | `VARCHAR(255)` | NOT NULL | — | Class |
| `hoop` | `VARCHAR(255)` | NULL | NULL | Hoop |
| `filler` | `VARCHAR(255)` | NULL | NULL | Filler |
| `inner_ring` | `VARCHAR(255)` | NULL | NULL | Inner ring |
| `outer_ring` | `VARCHAR(255)` | NULL | NULL | Outer ring |
| `thickness` | `VARCHAR(255)` | NULL | NULL | Ketebalan |
| `noted_material` | `TEXT` | NULL | NULL | Catatan material (**nama khusus SE**; ring memakai `material_noted`) |
| `noted_size_od_id` | `TEXT` | NULL | NULL | Catatan size |
| `noted_jobdesc` | `TEXT` | NULL | NULL | Catatan job description |
| `time_start` | `TIME` | NOT NULL | — | Jam mulai |
| `time_end` | `TIME` | NOT NULL | — | Jam selesai |
| `time_note` | `TEXT` | NULL | NULL | Keterangan waktu |
| `ganti_order_a` | `INT` | NULL | NULL | Stop A |
| `repair_b` | `INT` | NULL | NULL | Stop B |
| `material_tunggu_c` | `INT` | NULL | NULL | Stop C |
| `operator_d` | `INT` | NULL | NULL | Stop D |
| `maintenance_e` | `INT` | NULL | NULL | Stop E |
| `checking_f` | `INT` | NULL | NULL | Stop F |
| `finish_good_fg` | `INT` | NULL | NULL | Finish good (qty) |
| `reject` | `INT` | NULL | NULL | Qty reject |
| `shift` | `TINYINT` | NULL | NULL | Shift operator |
| `operator_id` | `INT` | NULL | NULL | Snapshot id user pembuat |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | Waktu input |

Index: `PRIMARY KEY (id)`, `KEY idx_tbl_se_operator_id (operator_id)`, `KEY idx_tbl_se_created_at (created_at)`.

> **Catatan penting**: SE **tidak** punya `material_type` maupun `product_name` (kolom material bernama `noted_material`, bukan `material_noted`). Laporan LHP meng-`NULL`-kan `material_type`/`product_name` untuk SE dan memakai `noted_material AS materialNoted`.

#### 1.2.6 `tbl_gnm` (Gasket Non Metal)

`ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `nama_operator` | `VARCHAR(255)` | NOT NULL | — | Snapshot nama operator |
| `so_no` | `VARCHAR(255)` | NOT NULL | — | Nomor SO |
| `job_description` | `TEXT` | NOT NULL | — | Job description |
| `size` | `VARCHAR(255)` | NOT NULL | — | Ukuran |
| `class` | `VARCHAR(255)` | NOT NULL | — | Class |
| `type_1` | `VARCHAR(255)` | NULL | NULL | Tipe 1 |
| `type_2` | `VARCHAR(255)` | NULL | NULL | Tipe 2 |
| `thickness` | `VARCHAR(255)` | NULL | NULL | Ketebalan |
| `material_noted` | `TEXT` | NULL | NULL | Catatan material |
| `noted_jobdesc` | `TEXT` | NULL | NULL | Catatan job description |
| `noted_size_od_id` | `TEXT` | NULL | NULL | Catatan size |
| `time_start` | `TIME` | NOT NULL | — | Jam mulai |
| `time_end` | `TIME` | NOT NULL | — | Jam selesai |
| `time_note` | `TEXT` | NULL | NULL | Keterangan waktu |
| `ganti_order_a` | `INT` | NULL | NULL | Stop A |
| `repair_b` | `INT` | NULL | NULL | Stop B |
| `material_tunggu_c` | `INT` | NULL | NULL | Stop C |
| `operator_d` | `INT` | NULL | NULL | Stop D |
| `maintenance_e` | `INT` | NULL | NULL | Stop E |
| `checking_f` | `INT` | NULL | NULL | Stop F |
| `finish_good_fg` | `INT` | NULL | NULL | Finish good (qty) |
| `reject` | `INT` | NULL | NULL | Qty reject |
| `shift` | `TINYINT` | NULL | NULL | Shift operator |
| `operator_id` | `INT` | NULL | NULL | Snapshot id user pembuat |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | Waktu input |

Index: `PRIMARY KEY (id)`, `KEY idx_tbl_gnm_operator_id (operator_id)`, `KEY idx_tbl_gnm_created_at (created_at)`.

> **Catatan**: GNM **tidak** punya `product_name`/`material_type`. GNM **tidak ikut** LHP report (bukan bagian laporan LHP), tetapi ikut dashboard/stats, all-data, dan recent-history.

---

### 1.3 Tabel log

Semua tabel log `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.

#### 1.3.1 `tbl_api_logs`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `method` | `VARCHAR(10)` | NOT NULL | — | HTTP method |
| `path` | `VARCHAR(512)` | NOT NULL | — | Path request (`req.originalUrl`) |
| `status_code` | `INT` | NOT NULL | — | Status HTTP response |
| `duration_ms` | `INT` | NOT NULL | — | Durasi (ms) |
| `ip` | `VARCHAR(64)` | NULL | NULL | IP klien (`req.ip`) |
| `request_body` | `JSON` | NULL | NULL | Body request (default TIDAK diisi; lihat §3.4) |
| `response_body` | `JSON` | NULL | NULL | Body response (default TIDAK diisi) |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | Waktu log |

Index: `PRIMARY KEY (id)`, `KEY idx_tbl_api_logs_created_at (created_at)`.

#### 1.3.2 `tbl_error_logs`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `message` | `TEXT` | NOT NULL | — | Pesan error |
| `stack` | `TEXT` | NULL | NULL | Stack trace |
| `code` | `VARCHAR(50)` | NULL | NULL | Kode error (mis. `ER_DUP_ENTRY`) |
| `route` | `VARCHAR(255)` | NULL | NULL | Path request |
| `method` | `VARCHAR(10)` | NULL | NULL | HTTP method |
| `request_body` | `JSON` | NULL | NULL | Body request |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | Waktu log |

Index: `PRIMARY KEY (id)`, `KEY idx_tbl_error_logs_created_at (created_at)`.

#### 1.3.3 `tbl_audit_logs`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `table_name` | `VARCHAR(100)` | NOT NULL | — | Nama tabel yang diaudit |
| `action` | `VARCHAR(10)` | NOT NULL | — | `INSERT`/`UPDATE`/`DELETE` |
| `record_id` | `INT` | NULL | NULL | id record |
| `old_data` | `JSON` | NULL | NULL | Data lama |
| `new_data` | `JSON` | NULL | NULL | Data baru |
| `actor` | `VARCHAR(255)` | NULL | NULL | Pelaku |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | Waktu log |

Index: `PRIMARY KEY (id)`, `KEY idx_tbl_audit_logs_created_at (created_at)`.

> **Catatan**: Ketiga tabel log **tidak diekspos untuk penulisan** via endpoint. Penulisan terjadi internal: API log via middleware `produksiRequestLogger`, error log via `errorHandler`, audit log via `LogService.createAuditLog` (dipanggil bila ada). Endpoint hanya **membaca** (`GET /produksi/logs*`).

---

### 1.4 Tabel LHP master

#### 1.4.1 `cs_kode_lhp` — plant master KODE

`ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `area` | `VARCHAR(10)` | NOT NULL | — | Area (`RING_1`/`RING_2`/`RING_3`/`SE`) — bagian PK |
| `kode` | `VARCHAR(40)` | NOT NULL | — | Kode tanaman — bagian PK |
| `size_norm` | `VARCHAR(60)` | NOT NULL | `''` | Ukuran ternormalisasi — bagian PK |
| `proses` | `VARCHAR(30)` | NOT NULL | `''` | Proses (mis. `OR`/`IR`/`SOLID`/`NO PRODUCTION`) — bagian PK |
| `nama_mc` | `VARCHAR(60)` | NOT NULL | — | Nama mesin / grup mesin |
| `size` | `VARCHAR(60)` | NOT NULL | `''` | Ukuran tampilan (bebas) |
| `class_name` | `VARCHAR(60)` | NULL | NULL | Nama class |
| `st` | `DECIMAL(10,6)` | NULL | NULL | Standard time (dikembalikan sebagai number) |
| `source` | `VARCHAR(20)` | NOT NULL | `'import'` | Asal baris: `import` (seed), `manual` (via API), `seed_meta` (baris digest tersembunyi) |
| `is_active` | `TINYINT(1)` | NOT NULL | `1` | 1=aktif, 0=tidak aktif (baris `seed_meta` selalu 0) |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | Waktu update |

- `PRIMARY KEY (area, kode, size_norm, proses)` — **PK komposit 4 kolom**.
- `KEY idx_kode_lhp_lookup (area, nama_mc, size_norm, proses)` — index lookup.

Baris tersembunyi: `seed_meta` (area=`__SEED__`, kode=digest sha256, `is_active=0`). Setiap pembacaan menyaring `is_active = 1` atau `source <> 'seed_meta'`.

#### 1.4.2 `cs_mesin_alias` — peta alias job description

`ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `area` | `VARCHAR(10)` | NOT NULL | — | Area — bagian PK |
| `jobdesc_norm` | `VARCHAR(80)` | NOT NULL | — | Job description ternormalisasi (uppercase, whitespace dirapatkan) — bagian PK |
| `nama_mc` | `VARCHAR(60)` | NOT NULL | — | Grup mesin target (boleh `''` untuk draft tanpa grup) |
| `is_confirmed` | `TINYINT(1)` | NOT NULL | `0` | 1=terkonfirmasi, 0=draft tebakan |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | Waktu update |

- `PRIMARY KEY (area, jobdesc_norm)` — **PK komposit 2 kolom**.

> Baris dengan `nama_mc = ''` (draft) **diabaikan** saat resolusi KODE (`getMesinAliases` memfilter `nama_mc <> ''`), sehingga entri yang memakainya jatuh ke `MESIN_TIDAK_DIKENAL`.

---

### 1.5 Tabel lama yang di-drop (`cs_*`)

`runMigrations()` memanggil `dropCsWorkflowTables()` yang menjalankan `DROP TABLE IF EXISTS` **child-first** untuk 8 tabel workflow CS/SO yang sudah dihapus:

| Urutan drop | Tabel |
|---|---|
| 1 | `cs_task_workers` |
| 2 | `cs_workflow_events` |
| 3 | `cs_tasks` |
| 4 | `cs_emergency_orders` |
| 5 | `cs_work_orders` |
| 6 | `cs_lines` |
| 7 | `cs_batches` |
| 8 | `cs_documents` |

Urutan child-first agar tidak memicu error FK. Guarded `IF EXISTS` → no-op pada DB baru, jalan sekali pada DB lama.

Selain itu, `dropProductionEntryCsNoColumn()` menghapus kolom `cs_no` dari 5 tabel entry LHP (`tbl_ring_satu`, `tbl_ring_dua`, `tbl_ring_tiga`, `tbl_se`, `tbl_djg`) bila masih ada — karena relasi CS/SO sudah hilang.

> **Yang dipertahankan**: `cs_kode_lhp` dan `cs_mesin_alias` (master LHP) tetap ada dan di-seed.

---

### 1.6 Perilaku migrasi idempotent

`runMigrations()` dijalankan **setiap boot** dan aman diulang (idempotent). Urutan:

1. `dropCsWorkflowTables()` — drop 8 tabel `cs_*` lama.
2. Loop `PRODUCTION_ENTRY_TABLES` → `CREATE TABLE IF NOT EXISTS` untuk 9 tabel `tbl_*` (6 entry + 3 log).
3. `CREATE TABLE IF NOT EXISTS cs_kode_lhp`.
4. `CREATE TABLE IF NOT EXISTS cs_mesin_alias`.
5. `migrateProductionEntryColumns()` — tambah kolom `reject` dan `shift` (`INT NULL` / `TINYINT NULL`) ke 5 tabel entry LHP (`tbl_ring_satu`/`ring_dua`/`ring_tiga`/`se`/`djg`) bila belum ada. Guarded oleh cek `information_schema.columns`.
6. `dropProductionEntryCsNoColumn()` — drop `cs_no` dari 5 tabel entry bila ada.
7. `migrateKodeLhpProsesWidth()` — lebarkan `cs_kode_lhp.proses` ke `VARCHAR(30)` bila masih lebih kecil (fix `ER_DATA_TOO_LONG` untuk nilai `NO PRODUCTION` = 13 char).
8. `migrateKodeLhpStScale()` — lebarkan `cs_kode_lhp.st` ke `DECIMAL(10,6)` bila scale-nya < 6.
9. `migrateUnsignedIds()` — konversi semua kolom id (`tbl_*` dan 3 log) dari `INT UNSIGNED` → signed `INT` sekali (Prisma memetakan UNSIGNED ke JS BigInt yang merusak JSON). Idempotent: langsung return bila tak ada yang unsigned.
10. `seedKodeLhp()` — seed master KODE bila stale.
11. `seedMesinAlias()` — seed mesin alias (selalu upsert chunked).

#### Mekanisme guard idempotent

| Helper | Fungsi |
|---|---|
| `columnExists(table, column)` | Cek `information_schema.columns` |
| `columnMaxChars(table, column)` | `CHARACTER_MAXIMUM_LENGTH` kolom |
| `columnNumericScale(table, column)` | `NUMERIC_SCALE` kolom |
| `columnIsUnsigned(table, column)` | Cek tipe `INT UNSIGNED` |
| `constraintExists(table, name)` | Cek `information_schema.referential_constraints` |

> `UNSIGNED_ID_FKS` (daftar FK yang harus di-drop sebelum ALTER tipe) saat ini **kosong** — tabel produksi tidak punya FK DB-level. Rutin tetap generik untuk masa depan.

---

### 1.7 Seed

#### 1.7.1 Seed master KODE (`cs_kode_lhp`)

Sumber: `lib/seed/kode-lhp.data.ts` — auto-generated oleh `scripts/gen-lhp-masters.mts`
(`npm run gen:masters`). **2.969 baris** (distribusi: RING_1 529, RING_2 778, RING_3 815, SE 847).
Tipe baris `KodeLhpSeedRow = { area, kode, sizeNorm, proses, namaMc, size, className, st }`.

Data berasal dari ekspor pabrik (tab-separated) yang di-vendor di
`lib/seed/data/lhp-masters/{ring1,ring2,ring3,se}.txt`. Baris `import` dihapus lalu ditulis
ulang setiap reseed, sehingga master sintetis lama tidak tertinggal.

> **Catatan layout kolom (tidak seragam).** `ring*.txt`: 0=kode, 1=nama_mc, 2=size, 3=class,
> 4=proses, 5=st. `se.txt`: 0=kode, 1=nama_mc, 2=size, 3=class, **4=st** (tanpa kolom proses).
> Heading seksi pada spreadsheet (mis. `EFF POWER PRESS`, `EFF-GERINDA`, `W2-NPR`) berisi label
> di kolom kode dengan sel lain kosong → dibuang lewat aturan `namaMc === ""`.

`size_norm` dihitung oleh `normalizeSize` di `lib/utils.ts` — **harus byte-for-byte identik**
dengan generator karena dipakai sebagai kunci join master ↔ entry produksi.

**Logika `seedKodeLhp()`:**

1. **Cek stale** (`seedIsStale`): hitung digest sha256 dari seluruh baris seed (kolom seed, urutan seed, dipisah `\u0000`, `st ?? ""`), lalu potong 40 char. Cari baris `cs_kode_lhp WHERE source = 'seed_meta' AND kode = <digest>`. Bila **tidak ada** → seed dianggap stale (perlu reseed). Guard row-count saja tidak cukup: master yang di-regenerate dengan jumlah baris sama tapi nilai beda tetap terdeteksi karena digest berubah.
2. **Hapus baris import lama**: `DELETE FROM cs_kode_lhp WHERE source = 'import' AND area IN ('RING_1','RING_2','RING_3','SE')` di awal transaksi. Seed adalah penggantian penuh katalog *import*; tanpa ini baris dari seed sebelumnya yang composite key-nya sudah tidak ada (mis. master sintetis lama dengan mesin `BUBUT1`/`CNC1`/`BOR1`) akan tertinggal. Baris `manual` dan marker `seed_meta` tidak tersentuh.
3. **Reseed** (satu transaksi): chunked `INSERT ... ON DUPLICATE KEY UPDATE` per ~500 baris (named placeholders unik per baris). `source='import'`, `is_active=1`. Kolom yang di-update saat duplikat: `nama_mc`, `size`, `class_name`, `st`, `source`, `is_active`.
4. **Marker**: hapus baris `seed_meta` lama, tulis baris marker baru (`area='__SEED__'`, `kode=<digest>`, `is_active=0`) **di dalam transaksi yang sama** → reseed gagal meninggalkan data & marker lama utuh.
5. `SEED_CHUNK_SIZE = 500`.

Baris `manual` (dibuat via API) **tidak pernah** ditimpa reseed — seeder hanya menyentuh baris `import`/`seed_meta`.

#### 1.7.2 Seed mesin alias (`cs_mesin_alias`)

Sumber data: `lib/seed/mesin-alias.source.ts` (data kurasi pabrik) → digenerate oleh
`scripts/gen-lhp-masters.mts` menjadi `lib/seed/mesin-alias.data.ts`. **81 baris**
(RING_1 8, RING_2 32, RING_3 24, SE 17). Tipe `MesinAliasSeedRow = { area, jobdescNorm, namaMc, isConfirmed }`.

`normalizeJobdesc` (trim + collapse + UPPERCASE) diterapkan saat generate, sehingga
`jobdesc_norm` di seed sudah sama dengan yang dihitung runtime dari input pengguna.

Baris dengan `namaMc: ""` adalah placeholder yang mesinnya belum diputuskan (mis.
`CAM PROFILE`, `CUT RING`, `CUTTING RING`, `FLATTENING`, `PAINTING`, `POWDER COATING`,
`CUT HOOP`, `SHAPING`); resolver mengabaikannya sehingga entri tersebut jatuh ke UNMATCHED.

**Logika `seedMesinAlias()` — digerakkan digest, SAMA seperti KODE:**

1. **Cek stale** (`aliasSeedIsStale`): digest sha256 dari (area, jobdescNorm, namaMc, confirmed),
   dipotong 40 char. Marker disimpan di `cs_kode_lhp` dengan `area = '__SEED_AL_'`
   (berbeda dari marker KODE `'__SEED__'`; keduanya muat `area VARCHAR(10)`).
2. Bila digest sama → **tidak melakukan apa pun**. Ini wajib: `runMigrations()` berjalan pada
   request pertama **setiap** process start, jadi tanpa guard, DELETE akan menghapus suntingan
   admin di setiap restart.
3. Bila berubah (satu transaksi): `DELETE FROM cs_mesin_alias WHERE area IN (...)` lalu chunked
   `INSERT ... ON DUPLICATE KEY UPDATE` per 500 baris, ditutup penulisan marker baru.

> Sebelumnya (sebelum data asli) bagian ini selalu upsert tanpa guard dan tanpa DELETE. Perubahan
> ini menambahkan guard digest + penggantian penuh agar alias basi (mis. yang menunjuk mesin
> sintetis lama) tidak tertinggal.

---

## 2. Daftar Endpoint

### 2.1 Ringkasan

Router internal dipasang di app root sebagai `/produksi/*`; nginx mengeksposnya sebagai `/api/cs/produksi/*`. `GET /health` di root service (tidak diproksi).

**Total: 45 endpoint produksi + 1 `/health`.**

| Method | Path internal | Path eksternal | Permission | Rate limit |
|---|---|---|---|---|
| GET | `/health` | (root, tidak diproksi) | — | global |
| POST | `/produksi/{module}` | `/api/cs/produksi/{module}` | `production:entry:create` | global |
| GET | `/produksi/{module}` | `/api/cs/produksi/{module}` | `dashboard:access` | global |
| PUT | `/produksi/{module}/{id}` | `/api/cs/produksi/{module}/{id}` | `production:entry:update` | global |
| DELETE | `/produksi/{module}/{id}` | `/api/cs/produksi/{module}/{id}` | `production:entry:delete` | global |
| GET | `/produksi/dashboard/stats` | `/api/cs/produksi/dashboard/stats` | `dashboard:access` | global |
| GET | `/produksi/dashboard/all-data` | `/api/cs/produksi/dashboard/all-data` | `dashboard:access` | **heavy** |
| GET | `/produksi/lhp` | `/api/cs/produksi/lhp` | `lhp:read` | global |
| GET | `/produksi/lhp/export` | `/api/cs/produksi/lhp/export` | `lhp:read` | **heavy** |
| GET | `/produksi/lhp/master-catalog` | `/api/cs/produksi/lhp/master-catalog` | `production:entry:create` | global |
| GET | `/produksi/lhp/master/kode` | `/api/cs/produksi/lhp/master/kode` | `lhp:master:read` | global |
| POST | `/produksi/lhp/master/kode` | `/api/cs/produksi/lhp/master/kode` | `lhp:master:manage` | global |
| PUT | `/produksi/lhp/master/kode` | `/api/cs/produksi/lhp/master/kode` | `lhp:master:manage` | global |
| DELETE | `/produksi/lhp/master/kode` | `/api/cs/produksi/lhp/master/kode` | `lhp:master:manage` | global |
| GET | `/produksi/lhp/master/mesin-alias` | `/api/cs/produksi/lhp/master/mesin-alias` | `lhp:master:read` | global |
| POST | `/produksi/lhp/master/mesin-alias` | `/api/cs/produksi/lhp/master/mesin-alias` | `lhp:master:manage` | global |
| PUT | `/produksi/lhp/master/mesin-alias` | `/api/cs/produksi/lhp/master/mesin-alias` | `lhp:master:manage` | global |
| GET | `/produksi/lhp/master/nama-mc` | `/api/cs/produksi/lhp/master/nama-mc` | `lhp:master:read` | global |
| GET | `/produksi/lhp/master/jobdesc-options` | `/api/cs/produksi/lhp/master/jobdesc-options` | `production:entry:access` | global |
| GET | `/produksi/lhp/efficiency/entities` | `/api/cs/produksi/lhp/efficiency/entities` | `lhp:read` | **heavy** |
| GET | `/produksi/lhp/efficiency/daily` | `/api/cs/produksi/lhp/efficiency/daily` | `lhp:read` | **heavy** |
| GET | `/produksi/lhp/efficiency/recap` | `/api/cs/produksi/lhp/efficiency/recap` | `lhp:read` | **heavy** |
| GET | `/produksi/recent-history/me` | `/api/cs/produksi/recent-history/me` | (hanya `authenticate`) | global |
| GET | `/produksi/logs` | `/api/cs/produksi/logs` | `dashboard:access` | **heavy** |
| GET | `/produksi/logs/errors` | `/api/cs/produksi/logs/errors` | `dashboard:access` | **heavy** |
| GET | `/produksi/logs/audit` | `/api/cs/produksi/logs/audit` | `dashboard:access` | **heavy** |

`{module}` ∈ `ring-satu` | `ring-dua` | `ring-tiga` | `djg` | `se` | `gnm`.

> **Selisih dengan `docs/openapi.yml`**: OpenAPI **tidak** mendokumentasikan 3 endpoint yang ada di route: `GET /produksi/dashboard/stats`, `GET /produksi/lhp/master-catalog`, dan `GET /produksi/recent-history/me`. Ketiganya didokumentasikan di sini dari kode sumber.

---

### 2.2 Autentikasi & Permission

**Middleware `authenticate`** (semua endpoint kecuali `/health`):
- Header wajib `Authorization: Bearer <JWT>`. Bila hilang/malformed → 401 `"Authorization header missing or malformed"`. Token kosong → 401 `"Authorization token is empty"`.
- Verifikasi `jwt.verify(token, env.JWT_ACCESS_SECRET)`. Gagal → 401 `"Invalid or expired access token"`.
- Claim JWT: `sub` (id user auth-backend, jadi `req.user.id`), `username`, `role_name` (fallback `role`), `permissions[]`.
- Token legacy (tanpa `permissions`) tetap lolos dengan `permissions = []` (degrade mulus).

**Middleware `requirePermission(...codes)`**:
- Butuh `req.user`. Bila tak ada → 401 `"Not authenticated"`.
- **Bypass** bila `role_name === 'ADMIN'` **atau** `permissions` mengandung literal `'*'`.
- Bila tak ada satu pun kode yang cocok → 403 `"Permission required: `<code>` (<label>)`".
- Label permission (`src/util/permissions.ts`): `production:entry:create`→"Production entry creation", `production:entry:delete`→"Production entry deletion", `production:entry:update`→"Production entry update", `dashboard:access`→"Dashboard", `lhp:read`→"Read LHP production reports", `lhp:master:read`→"Read LHP master data", `lhp:master:manage`→"Manage LHP master data".

**Kode permission yang dipakai service ini**: `production:entry:access`, `production:entry:create`, `production:entry:update`, `production:entry:delete`, `dashboard:access`, `lhp:read`, `lhp:master:read`, `lhp:master:manage`. (`users:read` dipakai auth-backend untuk directory; service ini hanya memanggilnya.) Kode di-seed di auth-backend; service ini **hanya memverifikasi** dari claim token.

**Foreman area scoping** (`enforceLhpArea`, `src/lib/area.ts`): foreman per-area (`FOREMAN_RING_1`→`RING_1`, `FOREMAN_RING_2`→`RING_2`, `FOREMAN_RING_3`→`RING_3`, `FOREMAN_SE`→`SE`, `FOREMAN_DJG`→`DJG`) hanya boleh membaca area miliknya. ADMIN dan literal `*` dikecualikan. Pelanggaran → 403 `"Report area is not authorized for this foreman"`. Bila role foreman meminta area lain → 403. `FOREMAN_DJG` dipetakan ke `DJG` yang **bukan** area LHP → efektif tidak bisa membaca area LHP mana pun.

---

### 2.3 Endpoint detail

#### 2.3.1 `GET /health`

- **Auth**: tidak ada. **Rate limit**: global.
- **Response 200**:
```json
{ "status": 200, "message": "OK" }
```

---

#### 2.3.2 Production entry — `POST /produksi/{module}`

- **Path eksternal**: `POST /api/cs/produksi/{module}`
- **Middleware**: `authenticate`, `requirePermission('production:entry:create')`.
- **Path param**: `module` ∈ `ring-satu|ring-dua|ring-tiga|djg|se|gnm`.
- **Body**: JSON, divalidasi zod per modul (schema create). **Field tak terdeklarasi ditolak** (zod `.object()` strict-by-default terhadap key tak dikenal → `unrecognized_keys`).

**Body Ring (`ring-satu`/`ring-dua`/`ring-tiga`)** — `RingSatuCreateSchema`:

| Field | Tipe | Wajib | Validasi |
|---|---|---|---|
| `jobDescription` | string | ya | — |
| `notedJobdesc` | string\|null | tidak | wajib bila `jobDescription` "Tidak Ada Pilihan" |
| `materialNoted` | string\|null | tidak | wajib bila product/material "Tidak Ada Pilihan" |
| `soNo` | string | ya | min 1 |
| `materialType` | string | ya | — |
| `productName` | string | ya | — |
| `size` | string | ya | min 1 |
| `class` | string | ya | min 1 |
| `thickness` | string\|null | tidak | wajib `notedSizeOdId` bila thickness "Tidak Ada Pilihan" |
| `notedSizeOdId` | string\|null | tidak | — |
| `timeStart` | string | ya | regex `^(?:[01]?\d\|2[0-3])[.:][0-5]\d$` (HH.MM/HH:MM), ditransformasi ke `HH:MM` |
| `timeEnd` | string | ya | idem `timeStart` |
| `gantiOrderA` | number\|null | tidak | — |
| `repairB` | number\|null | tidak | — |
| `materialTungguC` | number\|null | tidak | — |
| `operatorD` | number\|null | tidak | — |
| `maintenanceE` | number\|null | tidak | — |
| `checkingF` | number\|null | tidak | — |
| `finishGoodFG` | number\|null | tidak | — |
| `reject` | number(int)\|null | tidak | — |
| `shift` | number(int) | **ya** | min 1, max 2 ("Shift wajib dipilih (Shift 1 atau Shift 2)") |
| `timeNote` | string\|null | tidak | — |

`superRefine` (pesan Indonesia):
- `isNone(jobDescription) && isNone(notedJobdesc)` → issue pada `notedJobdesc`: "Noted Jobdesc wajib diisi saat Job Description Tidak Ada Pilihan".
- `(isNone(productName) || isNone(materialType)) && isNone(materialNoted)` → issue `materialNoted`: "Material Noted wajib diisi saat Product/Material Type Tidak Ada Pilihan".
- `isNone(thickness) && isNone(notedSizeOdId)` → issue `notedSizeOdId`: "Noted Size wajib diisi saat Thickness Tidak Ada Pilihan".

`isNone(v)` = `!v || v.trim().toUpperCase() === "Tidak Ada Pilihan"`.

**Body SE (`se`)** — `SeCreateSchema`: `soNo`(min1), `jobDescription`, `size`(min1), `class`(min1), `hoop`, `filler`, `innerRing`, `outerRing`, `thickness`, `notedMaterial`, `notedSizeOdId`, `notedJobdesc`, `timeStart`, `timeEnd`, `gantiOrderA`..`checkingF`, `finishGoodFG`, `reject`(int), `shift`(1..2, wajib), `timeNote`. `superRefine`: jobdesc→notedJobdesc; `(isNone(hoop)||isNone(filler)||isNone(innerRing)||isNone(outerRing)||isNone(thickness)) && isNone(notedMaterial)` → "Material Noted wajib diisi saat Material (HOOP/FILLER/IR/OR/Thickness) Tidak Ada Pilihan".

**Body DJG (`djg`)** — `DjgCreateSchema`: `productName`(min1), `soNo`(min1), `jobDescription`, `typeProduct`, `innerDiameter`, `outerDiameter`, `thickness`, `timeStart`, `timeEnd`, `fg`(number), `rework`(number), `metal`, `filler`, `notedJobdesc`, `notedSizeOdId`, `materialNoted`, `timeNote`. **Tidak ada `shift`/`reject`/`class`/`size`/stop A–F**. `superRefine`: jobdesc; `(isNone(typeProduct)||isNone(thickness)) && isNone(notedSizeOdId)` → "Noted Size wajib diisi saat Produk Type/Thickness Tidak Ada Pilihan"; `(isNone(metal)||isNone(filler)) && isNone(materialNoted)` → "Material Noted wajib diisi saat METAL/FILLER Tidak Ada Pilihan".

**Body GNM (`gnm`)** — `GnmCreateSchema`: `soNo`(min1), `jobDescription`, `size`(min1), `class`(min1), `type1`, `type2`, `thickness`, `materialNoted`, `notedJobdesc`, `notedSizeOdId`, `timeStart`, `timeEnd`, `gantiOrderA`..`checkingF`, `finishGoodFG`, `reject`(int), `shift`(1..2, wajib), `timeNote`. `superRefine`: jobdesc; `(isNone(type1)||isNone(type2)||isNone(thickness)) && isNone(notedSizeOdId)` → "Noted Size wajib diisi saat Product Type/Thickness Tidak Ada Pilihan".

**Perilaku service**: parse zod → resolve `namaOperator` (dari auth-backend `GET /api/auth/user/now`, fallback `username`) → sisipkan dengan `operatorId = req.user.id`. Insert gagal → pesan "Failed to create ..." (tetap HTTP 201).

- **Response 201**:
```json
{ "message": "Ring Satu data created successfully" }
```
Label: Ring Satu / Ring Dua / Ring Tiga / Double Jacket Gasket / Sealing Element / Gasket Non Metal.
- **Response 400** (zod): `{ "message": "Validation failed", "errors": [ { "field": "shift", "message": "Shift wajib dipilih (Shift 1 atau Shift 2)" } ] }`.
- **Response 500**: `{ "message": "Failed to create Ring Satu data" }`.

**Contoh request**:
```json
POST /api/cs/produksi/ring-satu
Authorization: Bearer <jwt>
{
  "jobDescription": "P. PRESS 1",
  "soNo": "SO-2026-001",
  "materialType": "STAINLESS",
  "productName": "RING OR 4\"",
  "size": "4\"",
  "class": "150",
  "timeStart": "08:00",
  "timeEnd": "16:00",
  "gantiOrderA": 10,
  "repairB": 5,
  "shift": 1
}
```
**Contoh response**: `{ "message": "Ring Satu data created successfully" }`.

---

#### 2.3.3 Production entry — `GET /produksi/{module}`

- **Path eksternal**: `GET /api/cs/produksi/{module}`
- **Middleware**: `authenticate`, `requirePermission('dashboard:access')`.
- **Query params**:

| Nama | Tipe | Default | Wajib | Keterangan |
|---|---|---|---|---|
| `search` | string | — | tidak | LIKE `%search%` pada kolom tertentu (lihat bawah) |
| `dateFrom` | string `YYYY-MM-DD` | — | tidak | Batas bawah inklusif `DATE(created_at)` |
| `dateTo` | string `YYYY-MM-DD` | — | tidak | Batas atas inklusif `DATE(created_at)` |
| `page` | int | 1 | tidak | min 1 |
| `pageSize` | int | 15 | tidak | di-clamp ke **max 100** |

Kolom search per modul: ring → `nama_operator, so_no, product_name, size`; DJG → `nama_operator, so_no, product_name, type_product`; SE/GNM → `nama_operator, so_no, job_description, size`.

`dateFrom`/`dateTo` invalid → 400 `"dateFrom must be a valid date in YYYY-MM-DD format"` (atau `dateTo`).

- **Perilaku**: daftar urut `id DESC`, `nama_operator` di-rewrite ke full_name terkini (via directory auth-backend).
- **Response 200**:
```json
{
  "data": [ { "id": 12, "namaOperator": "...", "soNo": "...", "timeStart": "08:00:00", "createdAt": "..." } ],
  "pagination": { "page": 1, "pageSize": 15, "total": 42, "totalPages": 3 }
}
```
- **Response 400**: `{ "message": "dateFrom must be a valid date in YYYY-MM-DD format" }`.

---

#### 2.3.4 Production entry — `PUT /produksi/{module}/{id}`

- **Path eksternal**: `PUT /api/cs/produksi/{module}/{id}`
- **Middleware**: `authenticate`, `requirePermission('production:entry:update')`.
- **Path params**: `module` (enum), `id` (int ≥ 1).
- **Body**: **sama persis** dengan schema CREATE modul tersebut (validasi zod create).
- **Perilaku**: memperbarui **semua kolom data** satu entry. **Identitas dipertahankan**: `operator_id` dan `nama_operator` **tidak pernah** diubah.
- **Response 200**: `{ "message": "Ring Satu data updated successfully" }`.
- **Response 400**: `{ "message": "Invalid id" }` (id bukan int>0) atau `{ "message": "Validation failed", "errors": [...] }`.
- **Response 404**: `{ "message": "Ring Satu record not found" }`.
- **Response 500**: `{ "message": "Failed to update Ring Satu data" }`.

---

#### 2.3.5 Production entry — `DELETE /produksi/{module}/{id}`

- **Path eksternal**: `DELETE /api/cs/produksi/{module}/{id}`
- **Middleware**: `authenticate`, `requirePermission('production:entry:delete')`.
- **Path params**: `module`, `id` (int ≥ 1).
- **Response 200**: `{ "message": "Ring Satu data deleted successfully" }`.
- **Response 400**: `{ "message": "Invalid id" }`.
- **Response 404**: `{ "message": "Ring Satu record not found" }`.
- **Response 500**: `{ "message": "Failed to delete Ring Satu data" }`.

---

#### 2.3.6 `GET /produksi/dashboard/stats`

- **Path eksternal**: `GET /api/cs/produksi/dashboard/stats`
- **Middleware**: `authenticate`, `requirePermission('dashboard:access')`.
- **Query params**:

| Nama | Tipe | Default | Wajib | Keterangan |
|---|---|---|---|---|
| `dateFrom` | `YYYY-MM-DD` | — | tidak | Filter `DATE(created_at)` |
| `dateTo` | `YYYY-MM-DD` | — | tidak | Filter `DATE(created_at)` |
| `module` | enum `RING_1\|RING_2\|RING_3\|DJG\|SE\|GNM` | — | tidak | Batasi agregat ke satu modul |

- **Perilaku**: agregat dari tabel yang dipilih (semua modul bila `module` kosong). `moduleCounts` selalu global (tidak ter-scope modul terpilih). `topOperators` (max 10) & `recentActivities` (max 15) di-rewrite nama operator ke full_name terkini.
- **Response 200**:
```json
{
  "data": {
    "totalRecords": 1234,
    "totalFinishGood": 98765,
    "totalNonProductiveMinutes": 4321,
    "moduleCounts": { "ringSatu": 100, "ringDua": 90, "ringTiga": 80, "djg": 20, "se": 30, "gnm": 10 },
    "nonProductiveBreakdown": { "gantiOrderA": 100, "repairB": 90, "materialTungguC": 80, "operatorD": 70, "maintenanceE": 60, "checkingF": 50 },
    "topOperators": [ { "name": "Budi", "operatorId": 5, "totalJobs": 42, "totalFg": 1000 } ],
    "recentActivities": [ { "id": 9, "module": "Ring 1", "soNo": "SO-1", "namaOperator": "Budi", "operatorId": 5, "productName": "...", "finishGood": 12, "timeStart": "08:00:00", "timeEnd": "16:00:00", "createdAt": "..." } ]
  }
}
```
- **Response 400**: `{ "message": "module must be one of: RING_1, RING_2, RING_3, DJG, SE, GNM" }` atau pesan date filter.

---

#### 2.3.7 `GET /produksi/dashboard/all-data`

- **Path eksternal**: `GET /api/cs/produksi/dashboard/all-data`
- **Middleware**: `heavyRateLimiter`, `authenticate`, `requirePermission('dashboard:access')`.
- **Query params**:

| Nama | Tipe | Default | Wajib | Keterangan |
|---|---|---|---|---|
| `module` | enum `RING_1\|RING_2\|RING_3\|DJG\|SE\|GNM` (atau key `ring1`..`gnm`) | semua 6 | tidak | Baca satu modul saja |
| `page` | int | 1 | tidak | — |
| `pageSize` | int | 15 | tidak | **di-clamp server-side ke max 100** (`ALL_DATA_MAX_PAGE_SIZE`) |

- **Perilaku**: dump entry per modul yang di-window `page`/`pageSize`, urut `id DESC`. `pagination` menggabungkan window; `totals` = jumlah baris penuh per modul.
- **Response 200**:
```json
{
  "data": { "ring1": [ { "id": 1, "...": "..." } ], "ring2": [], "ring3": [], "djg": [], "se": [], "gnm": [] },
  "pagination": { "page": 1, "pageSize": 15, "total": 1234, "totalPages": 83 },
  "totals": { "ring1": 100, "ring2": 90, "ring3": 80, "djg": 20, "se": 30, "gnm": 10 }
}
```
- **Response 400**: `{ "message": "module must be one of: RING_1, RING_2, RING_3, DJG, SE, GNM" }` atau `{ "message": "module must be a string" }`.

---

#### 2.3.8 `GET /produksi/lhp`

- **Path eksternal**: `GET /api/cs/produksi/lhp`
- **Middleware**: `authenticate`, `requirePermission('lhp:read')`, + scoping `enforceLhpArea`.
- **Query params** (schema `normalSchema`, **strict** — field tak dikenal → 400):

| Nama | Tipe | Default | Wajib | Keterangan |
|---|---|---|---|---|
| `area` | enum `RING_1\|RING_2\|RING_3\|SE` | — | **ya** | Area LHP |
| `dateFrom` | `YYYY-MM-DD` | — | tidak | Batas bawah `DATE(created_at)` |
| `dateTo` | `YYYY-MM-DD` | — | tidak | Batas atas `DATE(created_at)` |
| `search` | string (max 200) | `''` | tidak | Cocokkan nama operator, mesin, proses, SO, KODE (case-insensitive) |
| `page` | int | 1 | tidak | max 1.000.000 |
| `pageSize` | int | **15** | tidak | **max 100** |

Validasi: query strict; `area` wajib; bila `dateFrom > dateTo` → 400 `"dateFrom must not exceed dateTo"`.

- **Perilaku**:
  - Filter baris `DATE(created_at)` antara tanggal; urut `created_at ASC, id ASC`.
  - Tiap baris diperkaya KODE master (`resolveKode`) + metrik (`computeLhpMetrics`) + shift (`resolveShift`).
  - `summary` dihitung atas seluruh filtered set (maks 10000 baris; `summaryCapped=true` bila lebih, `pagination.total` tetap exact dari COUNT).
  - Jalur `search`: seluruh filtered set dimuat (cap `LHP_SCAN_CAP` default 20000; `truncated=true` bila kena cap). Saat search, `summaryCapped=false`.
- **Response 200**:
```json
{
  "data": [ { "id": 1, "tanggal": "2026-08-01", "shift": 1, "shiftSource": "INPUT", "start": "08:00", "stop": "16:00", "kode": "P3-4\"", "namaMesin": "PRESS3", "matchStatus": "OK", "eff": 87.5, "qty": 100, "...": "..." } ],
  "summary": { "total": 120, "matched": 100, "fallback": 10, "ambiguous": 5, "unmatched": 5, "totalQty": 12000, "totalStop": 300, "totalJamProduksi": 4800, "avgEff": 85.2 },
  "summaryCapped": false,
  "truncated": false,
  "pagination": { "page": 1, "pageSize": 15, "total": 120, "totalPages": 8 }
}
```
- **Response 400**: `{ "status": 400, "message": "..." }` (AppError dari validasi) — mis. `"area: Required"`, `"dateFrom must not exceed dateTo"`, atau field tak dikenal.
- **Response 403**: `{ "status": 403, "message": "Report area is not authorized for this foreman" }`.

---

#### 2.3.9 `GET /produksi/lhp/export`

- **Path eksternal**: `GET /api/cs/produksi/lhp/export`
- **Middleware**: `heavyRateLimiter`, `authenticate`, `requirePermission('lhp:read')`, + scoping.
- **Query params**: sama seperti `GET /produksi/lhp` (`area`, `dateFrom`, `dateTo`, `search`, `page`, `pageSize`) tetapi **tanpa pagination** pada output.
- **Perilaku**: baris + summary sama seperti `/lhp`; **hard-cap 5000 baris** (`LHP_EXPORT_CAP`). `truncated=true` bila lebih. Jalur search juga dibatasi `LHP_SCAN_CAP`.
- **Response 200**:
```json
{ "data": [ { "id": 1, "...": "..." } ], "summary": { "total": 5000, "...": "..." }, "truncated": false }
```

---

#### 2.3.10 `GET /produksi/lhp/master-catalog`

- **Path eksternal**: `GET /api/cs/produksi/lhp/master-catalog`
- **Middleware**: `authenticate`, `requirePermission('production:entry:create')`. **Tanpa** scoping area.
- **Query params**: `area` (enum `RING_1|RING_2|RING_3|SE`, wajib).
- **Perilaku**: katalog mesin+size dari master KODE area tersebut. Menyaring baris tanpa `namaMc`/`size`/`sizeNorm` dan baris non-standar (`*-NSTD` atau `sizeNorm === 'NSTD'`). Mesin diurut alfabetis; size diurut numerik.
- **Response 200**:
```json
{ "area": "RING_1", "machines": [ { "namaMc": "PRESS1", "sizes": ["2\"", "3\"", "4\""] } ] }
```
- **Response 400**: `{ "status": 400, "message": "area must be one of RING_1, RING_2, RING_3, SE" }`.

---

#### 2.3.11 `GET /produksi/lhp/master/kode`

- **Path eksternal**: `GET /api/cs/produksi/lhp/master/kode`
- **Middleware**: `authenticate`, `requirePermission('lhp:master:read')`, + scoping area.
- **Query params**: `area` (wajib), `search` (opsional, max 200), `page`, `pageSize` (max 100).
- **Perilaku**: daftar `cs_kode_lhp` satu area, urut `nama_mc ASC, kode ASC`. Baris `source='seed_meta'` tidak pernah dikembalikan. Search case-insensitive pada `kode, size_norm, proses, nama_mc, size, class_name`. Foreman area lain → 403.
- **Response 200**:
```json
{
  "data": [ { "area": "RING_1", "kode": "P1-4\"", "sizeNorm": "4\"", "proses": "OR", "namaMc": "PRESS1", "size": "4\"", "className": null, "st": 1.25, "source": "import", "isActive": true, "updatedAt": "2026-08-01T00:00:00.000Z" } ],
  "pagination": { "page": 1, "pageSize": 20, "total": 532, "totalPages": 27 }
}
```

---

#### 2.3.12 `POST /produksi/lhp/master/kode`

- **Path eksternal**: `POST /api/cs/produksi/lhp/master/kode`
- **Middleware**: `authenticate`, `requirePermission('lhp:master:manage')`, + scoping area.
- **Body** (`KodeLhpWrite`): `area` (wajib, enum), `kode` (wajib), `sizeNorm` (default `''`), `proses` (default `''`), `namaMc` (wajib), `size` (default `''`), `className` (nullable), `st` (number\|null), `isActive` (bool, default true).
- **Perilaku**: text di-trim; `st` number|null; `is_active` boolean; **`source` selalu dipaksa `manual`**. `size_norm` disimpan apa adanya (tidak auto-normalisasi). Duplikat PK komposit → 409.
- **Response 201**: `{ "message": "KODE P1-4\" data created successfully" }`.
- **Response 400**: `{ "status": 400, "message": "kode is required" }` / `"nama_mc is required"` / `"st must be a number"` / `"is_active must be a boolean"` / area invalid.
- **Response 409**: `{ "status": 409, "message": "A KODE row with the same area/kode/size_norm/proses already exists" }`.

---

#### 2.3.13 `PUT /produksi/lhp/master/kode`

- **Path eksternal**: `PUT /api/cs/produksi/lhp/master/kode`
- **Middleware**: `authenticate`, `requirePermission('lhp:master:manage')`, + scoping (area dari `key`).
- **Body** (`KodeLhpUpdate`): `{ key: KodeLhpKey, data: KodeLhpWrite }`.
  - `key` = `{ area (wajib), kode (wajib), sizeNorm?, proses? }` (PK lama).
  - `data` = nilai baru (validasi sama dengan create).
- **Perilaku**: update baris by PK lama; `area` **tidak pernah** diubah; `source` dipaksa `manual`. 404 bila baris tak ada; 409 bila `data` bertabrakan dengan PK baris lain.
- **Response 200**: `{ "message": "KODE P1-4\" data updated successfully" }`.
- **Response 400**: `{ "status": 400, "message": "key is required" }` / `"data is required"` / area invalid.
- **Response 404**: `{ "status": 404, "message": "KODE record not found" }`.
- **Response 409**: `{ "status": 409, "message": "A KODE row with the same area/kode/size_norm/proses already exists" }`.

---

#### 2.3.14 `DELETE /produksi/lhp/master/kode`

- **Path eksternal**: `DELETE /api/cs/produksi/lhp/master/kode`
- **Middleware**: `authenticate`, `requirePermission('lhp:master:manage')`, + scoping.
- **Body** (`KodeLhpKey`): `{ area (wajib), kode (wajib), sizeNorm?, proses? }` — identitas via body (tidak ada id tunggal).
- **Response 200**: `{ "message": "KODE P1-4\" data deleted successfully" }`.
- **Response 400**: `{ "status": 400, "message": "key.kode is required" }` / area invalid.
- **Response 404**: `{ "status": 404, "message": "KODE record not found" }`.

---

#### 2.3.15 `GET /produksi/lhp/master/mesin-alias`

- **Path eksternal**: `GET /api/cs/produksi/lhp/master/mesin-alias`
- **Middleware**: `authenticate`, `requirePermission('lhp:master:read')`, + scoping area.
- **Query params**: `area` (wajib), `search` (opsional, max 200), `page`, `pageSize` (max 100).
- **Perilaku**: daftar `cs_mesin_alias` satu area, urut `jobdesc_norm ASC`. Search case-insensitive pada `jobdesc_norm, nama_mc`.
- **Response 200**:
```json
{
  "data": [ { "area": "RING_1", "jobdescNorm": "P. PRESS 1", "namaMc": "PRESS1", "isConfirmed": true, "updatedAt": "..." } ],
  "pagination": { "page": 1, "pageSize": 20, "total": 5, "totalPages": 1 }
}
```

---

#### 2.3.16 `POST /produksi/lhp/master/mesin-alias`

- **Path eksternal**: `POST /api/cs/produksi/lhp/master/mesin-alias`
- **Middleware**: `authenticate`, `requirePermission('lhp:master:manage')`, + scoping.
- **Body** (`MesinAliasWrite`): `area` (wajib), `jobdesc`/`jobdescNorm` (salah satu wajib), `namaMc` (opsional; kosong → `''`), `isConfirmed` (bool, default true).
- **Perilaku**: `jobdesc_norm` dinormalisasi (whitespace dirapatkan, UPPERCASE). Duplikat PK `(area, jobdesc_norm)` → 409.
- **Response 201**: `{ "message": "MESIN ALIAS P. PRESS 1 data created successfully" }`.
- **Response 400**: `{ "status": 400, "message": "jobdesc is required" }` / `"is_confirmed must be a boolean"` / area invalid.
- **Response 409**: `{ "status": 409, "message": "A machine alias with the same area/jobdesc already exists" }`.

---

#### 2.3.17 `PUT /produksi/lhp/master/mesin-alias`

- **Path eksternal**: `PUT /api/cs/produksi/lhp/master/mesin-alias`
- **Middleware**: `authenticate`, `requirePermission('lhp:master:manage')`, + scoping (area dari `key`).
- **Body** (`MesinAliasUpdate`): `{ key: MesinAliasKey, data: MesinAliasWrite }`.
  - `key` = `{ area (wajib), jobdescNorm?, jobdesc? }` (PK lama).
- **Perilaku**: update by PK lama; `area` tetap; `jobdesc_norm` boleh di-rename. 404 bila tak ada; 409 bila tabrakan PK.
- **Response 200**: `{ "message": "MESIN ALIAS P. PRESS 1 data updated successfully" }`.
- **Response 400/404/409**: sama polanya dengan kode (`"key is required"`, `"Machine alias record not found"`, `"A machine alias with the same area/jobdesc already exists"`).

---

#### 2.3.18 `GET /produksi/lhp/master/nama-mc`

- **Path eksternal**: `GET /api/cs/produksi/lhp/master/nama-mc`
- **Middleware**: `authenticate`, `requirePermission('lhp:master:read')`, + scoping area.
- **Query params**: `area` (wajib).
- **Perilaku**: nilai `nama_mc` distinct non-kosong satu area dari `cs_kode_lhp`, urut naik (untuk picker form entry).
- **Response 200**: `{ "data": ["PRESS1", "PRESS2", "PLASMA"] }`.

---

#### 2.3.19 `GET /produksi/lhp/master/jobdesc-options`

- **Path eksternal**: `GET /api/cs/produksi/lhp/master/jobdesc-options`
- **Middleware**: `authenticate`, `requirePermission('production:entry:access')`. **Tanpa** scoping area (non-sensitif; operator boleh baca area mana pun).
- **Query params**: `area` (wajib).
- **Perilaku**: nilai `jobdesc_norm` distinct non-kosong satu area dari `cs_mesin_alias`, urut naik (picker form entry).
- **Response 200**: `{ "data": ["BUBUT 1", "CNC", "P. PRESS 1"] }`.

---

#### 2.3.20 `GET /produksi/lhp/efficiency/{view}` — `entities` | `daily` | `recap`

- **Path eksternal**: `GET /api/cs/produksi/lhp/efficiency/{view}`
- **Middleware**: `heavyRateLimiter`, `authenticate`, `requirePermission('lhp:read')`, + scoping area.
- **Query params** (schema `efficiencySchema`, **strict**):

| Nama | Tipe | Default | Wajib | Keterangan |
|---|---|---|---|---|
| `area` | enum `RING_1\|RING_2\|RING_3\|SE` | — | **ya** | — |
| `entity` | enum `machine\|operator` | — | **ya** | Entitas yang direkap |
| `month` | `YYYY-MM` | — | kondisional | Wajib untuk `recap`; **tidak boleh** digabung `dateFrom`/`dateTo` |
| `dateFrom` | `YYYY-MM-DD` | — | kondisional | Untuk `entities`/`daily`: wajib **bersama** `dateTo` |
| `dateTo` | `YYYY-MM-DD` | — | kondisional | idem |
| `search` | string (max 200) | `''` | tidak | Cocokkan nama entitas/mesin (atau tanggal untuk daily) |
| `page` | int | 1 | tidak | max 1.000.000 |
| `pageSize` | int | 20 | tidak | max 200 |
| `entityKey` | string (max 2048) | — | wajib `daily` | Key opaque entitas |
| `machineKey` | string (max 2048) | — | opsional `daily` | Hanya untuk detail operator |

**Aturan validasi (`parseEfficiencyQuery`):**
- `month` **tidak boleh** digabung `dateFrom`/`dateTo` → 400 `"month cannot be combined with dateFrom/dateTo"`.
- `recap` wajib `month` → 400 `"recap requires month=YYYY-MM"`.
- `entities`/`daily` wajib punya `month` ATAU (`dateFrom` dan `dateTo`) → 400 `"Provide month or both dateFrom and dateTo"`.
- `daily`: `entityKey` wajib berawalan `` `${entity}:` `` → 400 `"entityKey must match entity"`; `machineKey` hanya valid untuk `entity=operator` dan harus berawalan `machine:` → 400 `"machineKey is only valid for operator detail"`.
- `entities`/`recap`: `entityKey`/`machineKey` **ditolak** → 400 `"Entity keys are only accepted by daily"`.
- Format key valid: `operator:id:<int>`, `operator:unknown:<int>`, `machine:unknown`, atau `<machine|operator:legacy>:<base64url>`. Key malformed → 400 `"Invalid entity key"`.
- Query strict: field tak dikenal / duplikat / nilai terstruktur → 400.

- **Perilaku**: satu snapshot repeatable-read (batch 1000 baris id, tanpa cap baris); semua waktu dalam **menit**; nama operator terkini di-resolve sekali setelah snapshot. Summary mencakup semua grup matching sebelum pagination. `recap`: satu baris per mesin atau per pasangan operator–mesin; `recondition = reject`.
- **Response 200** (bentuk `EfficiencyReport`):
```json
{
  "data": [ { "entityKey": "machine:UFJFU1Mx", "name": "PRESS1", "identity": "machine", "operatorId": null, "date": null, "machineKey": null, "machineName": null, "machineNames": ["PRESS1"], "workMinutes": 480, "a": 10, "b": 0, "c": 0, "d": 0, "e": 0, "f": 0, "totalStop": 10, "productionMinutes": 470, "quantity": 100, "reject": 2, "recondition": 2, "productivity": 21.3, "efficiency": 21.3, "timeEfficiency": 97.9, "capacity": 469.5, "workDays": 1, "operatorCount": 2 } ],
  "summary": { "workMinutes": 480, "...": "...", "workDays": 1, "operatorCount": 2 },
  "metadata": null,
  "pagination": { "page": 1, "pageSize": 20, "total": 3, "totalPages": 1 },
  "period": { "dateFrom": "2026-09-01", "dateTo": "2026-09-30", "dateBasis": "created_at" },
  "unit": "minutes",
  "complete": true,
  "sourceCount": 120,
  "warnings": []
}
```
- **Response 400**: `{ "status": 400, "message": "<issue>; <issue>" }` (AppError gabungan issue zod/aturan).

---

#### 2.3.21 `GET /produksi/recent-history/me`

- **Path eksternal**: `GET /api/cs/produksi/recent-history/me`
- **Middleware**: **hanya `authenticate`** (tanpa permission — semua user terautentikasi).
- **Query params**: `dateFrom`, `dateTo` (`YYYY-MM-DD`), `page` (default 1), `pageSize` (default 15, max 100).
- **Perilaku**: riwayat produksi milik caller (`operator_id = req.user.id`) di semua 6 modul, urut `createdAt DESC`. Baris legacy (`operator_id IS NULL`) tidak pernah cocok. `nama_operator` di-rewrite ke full_name terkini.
- **Response 200**:
```json
{
  "data": [ { "module": "RING_1", "operatorId": 5, "namaOperator": "Budi", "soNo": "SO-1", "productName": "...", "jobDescription": "...", "size": "4\"", "class": "150", "finishGoodFG": 12, "timeStart": "08:00:00", "timeEnd": "16:00:00", "createdAt": "..." } ],
  "pagination": { "page": 1, "pageSize": 15, "total": 30, "totalPages": 2 }
}
```
- **Response 400**: `{ "message": "dateFrom must be a valid date in YYYY-MM-DD format" }`.

---

#### 2.3.22 `GET /produksi/logs` | `/produksi/logs/errors` | `/produksi/logs/audit`

- **Path eksternal**: `/api/cs/produksi/logs`, `/api/cs/produksi/logs/errors`, `/api/cs/produksi/logs/audit`
- **Middleware**: `heavyRateLimiter`, `authenticate`, `requirePermission('dashboard:access')`.
- **Query params** (sama untuk ketiganya):

| Nama | Tipe | Default | Wajib | Keterangan |
|---|---|---|---|---|
| `limit` | int | 50 | tidak | min 1, max **500** (nilai invalid → fallback 50) |
| `beforeId` | int ≥ 1 | — | tidak | Keyset: baris dengan id < beforeId (halaman lebih lama) |
| `afterId` | int ≥ 1 | — | tidak | Keyset: baris dengan id > afterId (baris lebih baru) |

- **Perilaku**: `tbl_api_logs` / `tbl_error_logs` / `tbl_audit_logs`, urut `id DESC`. `cursor.nextBeforeId` = id tertua di halaman (null bila kosong), dipakai sebagai `beforeId` halaman berikutnya. Body request/response log default **null** (lihat §3.4).
- **Response 200**:
```json
{
  "data": [ { "id": 100, "method": "POST", "path": "/api/cs/produksi/ring-satu", "statusCode": 201, "durationMs": 45, "ip": "10.0.0.1", "requestBody": null, "responseBody": null, "createdAt": "..." } ],
  "count": 1,
  "cursor": { "beforeId": null, "afterId": null, "nextBeforeId": 100 }
}
```
- **Response 500**: `{ "message": "Failed to fetch API logs" }` (atau "error"/"audit").

---

### 2.4 Skema response ringkas

| Endpoint | Bentuk sukses |
|---|---|
| `GET /health` | `{ status, message }` |
| `POST /produksi/{module}` | `{ message }` (201) |
| `GET /produksi/{module}` | `{ data, pagination }` |
| `PUT /produksi/{module}/{id}` | `{ message }` |
| `DELETE /produksi/{module}/{id}` | `{ message }` |
| `GET /produksi/dashboard/stats` | `{ data }` |
| `GET /produksi/dashboard/all-data` | `{ data, pagination, totals }` |
| `GET /produksi/lhp` | `{ data, summary, summaryCapped, truncated, pagination }` |
| `GET /produksi/lhp/export` | `{ data, summary, truncated }` |
| `GET /produksi/lhp/master-catalog` | `{ area, machines }` |
| `GET /produksi/lhp/master/kode` | `{ data, pagination }` |
| `POST/PUT/DELETE /produksi/lhp/master/kode` | `{ message }` |
| `GET /produksi/lhp/master/mesin-alias` | `{ data, pagination }` |
| `POST/PUT /produksi/lhp/master/mesin-alias` | `{ message }` |
| `GET /produksi/lhp/master/nama-mc` | `{ data: string[] }` |
| `GET /produksi/lhp/master/jobdesc-options` | `{ data: string[] }` |
| `GET /produksi/lhp/efficiency/{view}` | `EfficiencyReport` |
| `GET /produksi/recent-history/me` | `{ data, pagination }` |
| `GET /produksi/logs*` | `{ data, count, cursor }` |

---

## 3. Catatan Lintas-Cutting

### 3.1 Format envelope response

Service ini **tidak** memakai satu envelope seragam. Ada **dua gaya** yang hidup berdampingan (warisan merge dari backend PG lama + controller LHP):

1. **Gaya produksi (flat)** — dipakai SEMUA controller produksi, LHP, master, efisiensi, log:
   - `{ data, pagination }`, `{ data, summary, ... }`, `{ data, count, cursor }`, `{ message }`, `{ data }`, `{ area, machines }`.
   - **Tanpa** pembungkus `status`.
2. **Gaya envelope `{ status, message }`** — hanya untuk:
   - `GET /health` → `{ status: 200, message: "OK" }`.
   - Error handler global (`AppError`, error DB, 404 route) → `{ status, message }`.

> **Penting untuk migrasi**: `docs/openapi.yml` mendeskripsikan "Success envelope: `{status, data}`", tetapi **kode aktual tidak begitu** — controller mengembalikan objek flat. Saat menulis ulang di Next.js, **ikuti kode aktual (flat)**, bukan deskripsi OpenAPI, agar klien (dashboard, entry website) tidak pecah.

Error dari controller produksi (400 zod) juga tidak memakai `status`: `{ message: "Validation failed", errors: [...] }`. Error date filter: `{ message }`. Sedangkan error dari controller LHP (yang melempar `AppError`) memakai `{ status, message }` via error handler.

**Envelope error handler global:**
```json
{ "status": 400, "message": "..." }
```
- `AppError` → `{ status: err.status, message: err.message }`.
- Duplikat DB → `{ status: 409, message: "Resource already exists (duplicate entry)" }`.
- FK violation → `{ status: 409, message: "Resource is in use or referenced" }`.
- Error tak terduga → `{ status: 500, message: "Internal server error" }` + persist ke `tbl_error_logs` (kecuali logging dimatikan).
- Route tidak ditemukan → `{ status: 404, message: "Route not found: <METHOD> <url>" }`.

### 3.2 Format pagination

**Offset-based** (mayoritas endpoint):
```json
{ "page": 1, "pageSize": 15, "total": 42, "totalPages": 3 }
```
- `totalPages = Math.max(1, Math.ceil(total / pageSize))` — **selalu minimal 1**.
- Parser `parsePagination`: `page = max(1, parseInt(page ?? 1))`, `pageSize = min(100, max(1, parseInt(pageSize ?? 15)))`. Default `pageSize` berbeda per endpoint: **15** untuk produksi/LHP, **20** untuk efisiensi, **15** untuk master.
- Nilai non-numerik → fallback ke default.

**Keyset-based** (log endpoints): `{ data, count, cursor: { beforeId, afterId, nextBeforeId } }`. `nextBeforeId` = id tertua di halaman → dipakai sebagai `beforeId` halaman berikutnya.

**Efisiensi** memakai `pagination` standar `{ page, pageSize, total, totalPages }` plus `metadata`, `period`, `unit`, `complete`, `sourceCount`, `warnings`.

### 3.3 Error handling

- Validasi body/query → **zod**. Controller produksi memetakan `ZodError` ke 400 `{ message: "Validation failed", errors: [{ field, message }] }`. LHP/efisiensi memakai `AppError` (pesan digabung `; `) → 400 `{ status, message }`.
- `AppError(message, status)` — kelas error HTTP utama (`src/util/http-error.ts`).
- `asyncHandler` membungkus handler async agar rejection diteruskan ke `errorHandler` (tidak mematikan proses).
- Konversi error DB (`isDuplicateError` → `P2002`/`ER_DUP_ENTRY`; `isForeignKeyError` → `P2003`/`ER_NO_REFERENCED_ROW_2`/`ER_ROW_IS_REFERENCED_2`) → 409.
- Error tak terduga → 500 + persist ke `tbl_error_logs` (via `LogService.createErrorLog`, fire-and-forget), kecuali `DISABLE_REQUEST_LOG=true` atau `LOG_LEVEL` < error.
- **Status kode yang dipakai**: 200, 201, 400, 401, 403, 404, 409, 429, 500.

### 3.4 Logging & observability

- **`produksiRequestLogger`** (dipasang di `app.use("/produksi", ...)`): setiap response dicatat ke `tbl_api_logs` fire-and-forget. **Default metadata only** (method, path, status, duration, ip). Body **tidak** disimpan kecuali `API_LOG_BODIES=true`, dan saat itu field sensitif di-redact (`password`, `token`, `authorization`, `secret`, `apikey`, dst.) serta endpoint bulk (`all-data`, `lhp/export`) tetap dikecualikan.
- **`Logger`** (console, gating by `LOG_LEVEL`): `error`, `apiLog`, `errorLog`, `auditLog`.
- `LogService.createApiLog/createErrorLog/createAuditLog` — validasi zod → echo console → persist fire-and-forget.

### 3.5 Area/permission scoping (foreman)

- Peta role → area (`src/lib/area.ts`): `FOREMAN_RING_1`→`RING_1`, `FOREMAN_RING_2`→`RING_2`, `FOREMAN_RING_3`→`RING_3`, `FOREMAN_SE`→`SE`, `FOREMAN_DJG`→`DJG`.
- `enforceLhpArea(user, area)` dipakai di **semua endpoint LHP & master** (kecuali `master-catalog` dan `jobdesc-options` yang sengaja loose). Bila `role_name === 'ADMIN'` atau `permissions` mengandung `'*'` → lolos. Bila role foreman dipetakan ke area berbeda dari `area` yang diminta → 403 `"Report area is not authorized for this foreman"`.
- Endpoint master kode/mesin-alias/nama-mc: foreman terkunci area → 403 bila minta area lain.
- `jobdesc-options`: **tanpa** scoping (hanya `production:entry:access`), sengaja agar operator bisa baca opsi area mana pun.
- Endpoint produksi entry (create/list/update/delete), dashboard, logs: **tidak** ter-scope area (hanya permission).

### 3.6 Perhitungan LHP & efficiency

#### 3.6.1 Resolusi KODE (`src/lib/lhp/kode.ts`)

`resolveKode(entry)` memetakan baris entry ke KODE master:

1. Normalisasi `jobDescription` (`normalizeJobdesc`: trim + rapatkan whitespace + UPPERCASE) → cari di peta alias (`cs_mesin_alias` area). Fallback: bila `normJob` persis nama mesin di katalog master.
2. Bila mesin tak dikenal → `UNMATCHED`, `reason = MESIN_TIDAK_DIKENAL`.
3. Normalisasi `size` (`normalizeSize`) → cari `(area, mc, sizeNorm, proses)` dengan `proses` dari `productName` (`IR`/`OR`, atau `SOLID`) → `OK`.
4. Fallback `(area, mc, sizeNorm)` → `FALLBACK` (prioritas baris `OR` bila tepat satu).
5. Size tak dikenal pada mesin dikenal → baris non-standar `*-NSTD` → `FALLBACK`.
6. `(area, mc)` saja bila tepat satu kandidat → `FALLBACK`.
7. Lebih dari satu kandidat di langkah mana pun → `AMBIGUOUS` (pilih kode terkecil secara deterministik, `candidates = jumlah`).
8. Tak ada kandidat → `UNMATCHED`, `reason = KODE_TIDAK_DITEMUKAN`.

`normalizeSize` **harus byte-for-byte sama** dengan versi di `tools/gen-lhp-masters.mjs` (mengubah curly quote → straight, UPPERCASE, `DN ` → `DN`, digit+spasi+huruf dirapatkan, ` /` → `/`).

`prosesFromProductName`: deteksi `OR` (menang) atau `IR` dengan word-boundary. `fallbackOrIr`: fallback `SOLID`.

#### 3.6.2 Metrik LHP (`src/lib/lhp/calc.ts`)

- `menit` = menit kerja antara `timeStart` dan `timeEnd`; bila `end < start` tambah 1440 (lintas tengah malam).
- `jamKerja` = `menit / 60` (jam).
- `totalStop` = A+B+C+D+E+F (**Finish Good TIDAK termasuk**).
- `jamProduksi` = `menit - totalStop` — **tetap dalam MENIT** (bukan dibagi 60; sesuai template pabrik).
- `stMargin` = `st / ST_MARGIN_DIVISOR` (`ST_MARGIN_DIVISOR = 1`); `null` bila `st` null.
- `effProductionRatio` = `(qty / qty) * 100` → **100** bila `qty > 0`, **0** bila `qty = 0`. (Reject belum dipipe ke metrik.)
- `produktivitas` = `((qty * stMargin) / menitProduksi) * 100` bila `stMargin != null` dan `menitProduksi > 0`; selain itu **0**. (Persentase.)
- `eff` = `produktivitas * effProductionRatio / 100` (persentase).
- Setiap pembagian dijaga: kembalikan `0` (bukan `NaN`/`Infinity`) saat pembagi nol; `null` hanya bila input hilang membuat metrik tak bermakna (`stMargin` tanpa `st`).

#### 3.6.3 Shift (`src/lib/lhp/shift.ts`)

- Batas shift: 07:00–14:59 → 1, 15:00–22:59 → 2, 23:00–06:59 → 3.
- `resolveShift(shift, timeStart)`: bila `shift` ∈ {1,2,3} → `shiftSource = 'INPUT'`; selain itu (termasuk NULL legacy) → derivasi dari `timeStart`, `shiftSource = 'DERIVED'`.

#### 3.6.4 Summary LHP (`summarize`)

- `total` = jumlah baris; hitung `matched`/`fallback`/`ambiguous`/`unmatched` per `matchStatus`.
- `totalQty` = Σ `qty`; `totalStop` = Σ `totalStop`; `totalJamProduksi` = Σ `jamProduksi` (menit, dibulatkan 2 desimal).
- `avgEff` = rata-rata `eff` (2 desimal), `null` bila tak ada baris.

#### 3.6.5 Efisiensi (`src/lib/lhp/efficiency.ts`)

- **Identitas**: `operatorIdentity` → `operator:id:<n>` (punya `operatorId` valid), `operator:legacy:<base64url>` (punya nama), `operator:unknown:<rowId>` (tanpa nama). `machineIdentity` → `machine:<base64url>` (punya `namaMesin`) atau `machine:unknown`.
- **Metrik per baris**: `workMinutes=menit`, `productionMinutes=jamProduksi`, `quantity=qty`, `reject=recondition=reject`, `productivity=produktivitas`, `efficiency=eff`, `timeEfficiency=null`, `capacity=null`.
- **Agregasi aditif** (`additive`): `workMinutes, a..f, totalStop, productionMinutes, quantity, reject, recondition` dijumlah.
- **Periode (periodMetrics)**: kelompokkan per tanggal → `dailyMetrics` tiap hari → `totals` atas hasil harian. `productivity`/`efficiency` = **mean** (rata-rata) dari nilai harian (termasuk nol). `timeEfficiency = productionMinutes * 100 / workMinutes` (dihitung ulang, null bila pembagi 0). `capacity = quantity * 100 / productivity` (dihitung ulang; null bila `productivity` null). `workDays` = jumlah tanggal unik; `operatorCount` = jumlah identitas operator unik.
- **Recap**: satu baris per mesin, atau per pasangan operator–mesin. Footer recap: `capacity` = **Σ capacity baris** (null bila ada capacity undefined), persentase = mean baris, `timeEfficiency` dihitung ulang dari Σ waktu.
- **Search**: `entities`/`recap` mencocokkan nama entitas/mesin (memilih **grup entitas penuh**, bukan fakta parsial); `daily` mencocokkan tanggal (ISO atau `dd/mm/yyyy`).
- **Warnings** dikumpulkan bila: identitas operator legacy/unknown, mesin belum terpetakan/ambigu, `st` null, atau ada nilai negatif. Bila sumber dipotong `LHP_SCAN_CAP`, warning tambahan ditambahkan.
- **Tanpa rounding/clamping/konversi jam/shift count** di server; dashboard yang mengonversi menit → jam.

### 3.7 Konstanta & konfigurasi penting

| Konstanta | Nilai | Lokasi |
|---|---|---|
| `LHP_SCAN_CAP` | 20000 (env `LHP_SCAN_CAP`) | `lhp.service.ts` |
| `LHP_SUMMARY_CAP` | 10000 | `lhp.service.ts` |
| `LHP_EXPORT_CAP` | 5000 | `lhp.service.ts` |
| `LHP_BATCH_SIZE` | 1000 | `lhp.repo.ts` |
| `ALL_DATA_MAX_PAGE_SIZE` | 100 | `dashboard.repo.ts` |
| `SEED_CHUNK_SIZE` | 500 | `migrate.ts` |
| `ST_MARGIN_DIVISOR` | 1 | `lhp/calc.ts` |
| `KODE_LHP_PROSES_MAX_CHARS` | 30 | `migrate.ts` |
| `KODE_LHP_ST_PRECISION/SCALE` | 10 / 6 | `migrate.ts` |
| Global rate limit | 300/menit | `rate-limit.ts` |
| Heavy rate limit | 30/menit | `rate-limit.ts` |
| Operator-name cache TTL | 60_000 ms | `operator-name.service.ts` |
| Auth directory timeout | 2000 ms | `operator-name.service.ts` |

### 3.8 Integrasi auth-backend (operator name)

`operator-name.service.ts` memanggil auth-backend (base `AUTH_API_URL`):
- `GET /api/auth/user/directory` (butuh `users:read`) → peta `id → full_name` semua user, di-cache 60 detik. Gagal/timeout → peta kosong (fallback ke snapshot `nama_operator` tersimpan).
- `GET /api/auth/user/now` (self-profile, bekerja dengan token apa pun termasuk OPERATOR) → `full_name` caller, dipakai saat create untuk memperbaiki snapshot; fallback ke `username` JWT.

### 3.9 Catatan penting untuk penulisan ulang Next.js

1. **Envelope flat** untuk controller (bukan `{status,data}`) — lihat §3.1.
2. **Nama kolom material berbeda**: ring = `material_noted`, SE = `noted_material`. Jangan tertukar.
3. **DJG tanpa `size`/`class`/`shift`/`reject`/stop A–F**; GNM tanpa `product_name`/`material_type`; SE tanpa `product_name`/`material_type`.
4. **GNM & DJG tidak ikut LHP report** (LHP hanya RING_1/2/3/SE). Keduanya tetap ikut dashboard/all-data/history.
5. **LHP filter tanggal memakai `DATE(created_at)`**, bukan `time_start`/`time_end`.
6. **`jamProduksi` dalam MENIT**, `jamKerja` dalam jam. Ini disengaja.
7. **`time_start`/`time_end` bertipe `TIME`** — saat porting, simpan sebagai TIME, bukan timestamp.
8. **PK komposit**: `cs_kode_lhp (area,kode,size_norm,proses)`, `cs_mesin_alias (area,jobdesc_norm)` — DELETE/PUT memakai key di body, bukan id.
9. **`source='seed_meta'`** harus selalu disembunyikan dari pembacaan.
10. **Id harus signed INT** (bukan UNSIGNED) agar tidak jadi BigInt di JSON.
11. **Seed idempotent** dengan digest sha256; baris `manual` tak boleh tertimpa reseed.
12. **Foreman scoping** hanya pada endpoint LHP/master (kecuali `master-catalog` & `jobdesc-options`).
13. **Rate limit** heavy pada: `dashboard/all-data`, `lhp/export`, `lhp/efficiency/*`, `logs*`.
14. **`recent-history/me` tanpa permission** (cukup terautentikasi).
