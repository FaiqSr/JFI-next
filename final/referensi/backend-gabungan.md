# Backend Gabungan — Satu Aplikasi, Satu Database

> **Dokumen gabungan** dari [`auth-backend.md`](auth-backend.md) dan
> [`csServices.md`](csServices.md). Menggabungkan **dua service backend**
> (auth-backend + csServices) menjadi **satu backend** dengan **satu database**,
> lengkap dengan **relasi foreign key antara `users.id` (auth) dan tabel-tabel
> produksi (cs)**.
>
> Ini adalah sumber kebenaran untuk menulis ulang backend di Next.js sebagai satu
> aplikasi (Route Handlers) di atas satu skema MySQL.
>
> Sumber: `JFI-Backend/auth-backend` + `JFI-Backend/csServices`.

---

## 0. Ringkasan

Saat ini ada **dua database** di satu instance MySQL:

| Service | Database | Tabel | Endpoint |
|---|---|---|---|
| `auth-backend` | `auth_db` | 5 (auth) | 19 |
| `csServices` | `cs_db` | 11 (cs) | 46 |

Setelah digabung:

| Target | Database | Tabel | Endpoint |
|---|---|---|---|
| Backend gabungan (Next.js) | **`jfi_db`** (satu) | **16** (5 auth + 11 cs) | **64** unik (+1 `/health` gabungan) |

**Yang berubah:**
1. Dua database (`auth_db` + `cs_db`) → **satu** database `jfi_db`.
2. `operator_id` di 6 tabel produksi kini menjadi **foreign key nyata** ke
   `users(id)` (sebelumnya hanya snapshot angka tanpa FK).
3. Tipe `id` diseragamkan menjadi **signed `INT`** (sebelumnya auth `INT UNSIGNED`,
   cs signed `INT`) — syarat mutlak agar FK bisa dibuat.

**Yang TIDAK berubah** (agar klien lama tetap jalan):
- Bentuk envelope response **per grup** (auth `{status,...}`, cs **flat**) — lihat §4.
- Path eksternal `/api/auth/*` dan `/api/cs/produksi/*`.
- Kontrak JWT & permission code.
- Snapshot `nama_operator` tetap disimpan (nama historis tetap ada walau user dihapus).

---

## 1. Arsitektur Target

```
                        ┌──────────────────────────────────────┐
                        │           Next.js (satu app)         │
                        │  app/api/auth/**   app/api/cs/**     │
                        └───────────────┬──────────────────────┘
                                        │  mysql2/promise (pool)
                                        ▼
                        ┌──────────────────────────────────────┐
                        │        MySQL 8 — database jfi_db      │
                        │  ┌── 5 tabel auth ──────────────┐     │
                        │  │ roles, users, permissions,    │     │
                        │  │ role_permissions,             │     │
                        │  │ user_permission_overrides     │     │
                        │  └───────────┬───────────────────┘     │
                        │              │ FK users.id             │
                        │  ┌───────────▼───────────────────┐     │
                        │  │ 11 tabel cs                   │     │
                        │  │ tbl_ring_satu/dua/tiga,       │     │
                        │  │ tbl_djg, tbl_se, tbl_gnm      │─────┤ operator_id → users.id
                        │  │ tbl_api_logs, tbl_error_logs, │     │
                        │  │ tbl_audit_logs,               │     │
                        │  │ cs_kode_lhp, cs_mesin_alias   │     │
                        │  └───────────────────────────────┘     │
                        └──────────────────────────────────────┘
```

Lapisan aplikasi (Next.js Route Handlers) tetap memakai pola yang ada:
`route → controller → service → repo`, validasi zod, raw SQL named placeholder.

---

## 2. Database Gabungan (`jfi_db`)

Charset `utf8mb4`, collation `utf8mb4_unicode_ci`, `ENGINE=InnoDB`.
Seluruh DDL **idempotent** (`CREATE TABLE IF NOT EXISTS` + tiap `ALTER`/`DROP`
dijaga cek `information_schema`), dijalankan otomatis saat boot.

### 2.1 Daftar tabel (16)

| # | Tabel | Grup | Keterangan |
|---|---|---|---|
| 1 | `roles` | auth | Role (ADMIN, OPERATOR, …) |
| 2 | `users` | auth | Akun + `role_id` FK, `is_active` |
| 3 | `permissions` | auth | Katalog permission code |
| 4 | `role_permissions` | auth | Junction role ↔ permission |
| 5 | `user_permission_overrides` | auth | Override ALLOW/DENY per user |
| 6 | `tbl_ring_satu` | cs entry | Produksi Ring 1 |
| 7 | `tbl_ring_dua` | cs entry | Produksi Ring 2 |
| 8 | `tbl_ring_tiga` | cs entry | Produksi Ring 3 |
| 9 | `tbl_djg` | cs entry | Double Jacket Gasket |
| 10 | `tbl_se` | cs entry | Sealing Element |
| 11 | `tbl_gnm` | cs entry | Gasket Non Metal |
| 12 | `tbl_api_logs` | cs log | Log request API |
| 13 | `tbl_error_logs` | cs log | Log error |
| 14 | `tbl_audit_logs` | cs log | Log audit INSERT/UPDATE/DELETE |
| 15 | `cs_kode_lhp` | cs master | Master KODE LHP (PK komposit 4 kolom) |
| 16 | `cs_mesin_alias` | cs master | Peta alias jobdesc → mesin (PK komposit 2 kolom) |

> Tabel workflow lama (`cs_documents`, `cs_batches`, `cs_lines`, `cs_work_orders`,
> `cs_emergency_orders`, `cs_tasks`, `cs_task_workers`, `cs_workflow_events`)
> **sudah dihapus** dan tidak dibuat lagi.

### 2.2 Tabel auth (5)

Semua id/foreign key pada **target akhir** memakai **signed `INT`** (lihat §2.4).

#### `roles`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | **PK** |
| `name` | `VARCHAR(50)` | NOT NULL | — | **UNIQUE** `uq_roles_name`, disimpan UPPERCASE |
| `description` | `VARCHAR(255)` | NULL | — | — |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

#### `users`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | **PK** — direferensikan tabel cs |
| `username` | `VARCHAR(100)` | NOT NULL | — | **UNIQUE** `uq_users_username` |
| `password` | `VARCHAR(255)` | NOT NULL | — | Hash bcrypt (cost 10) |
| `full_name` | `VARCHAR(150)` | NOT NULL | — | Nama lengkap |
| `role_id` | `INT` | NOT NULL | — | **FK** `fk_users_role` → `roles(id)` (RESTRICT) |
| `is_active` | `TINYINT(1)` | NOT NULL | `1` | Flag aktif |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

Keys: `PRIMARY KEY (id)`, `UNIQUE uq_users_username`, `KEY idx_users_role_id (role_id)`,
`CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)`.

#### `permissions`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | **PK** |
| `code` | `VARCHAR(100)` | NOT NULL | — | **UNIQUE** `uq_permissions_code` |
| `description` | `VARCHAR(255)` | NULL | — | — |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

#### `role_permissions`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `role_id` | `INT` | NOT NULL | — | bagian **PK komposit** |
| `permission_id` | `INT` | NOT NULL | — | bagian **PK komposit** |

Keys: `PRIMARY KEY (role_id, permission_id)`,
`fk_role_permissions_role → roles(id) ON DELETE CASCADE`,
`fk_role_permissions_permission → permissions(id) ON DELETE CASCADE`.

#### `user_permission_overrides`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | **PK** |
| `user_id` | `INT` | NOT NULL | — | FK → `users(id)` ON DELETE CASCADE |
| `permission_id` | `INT` | NOT NULL | — | FK → `permissions(id)` ON DELETE CASCADE |
| `effect` | `ENUM('ALLOW','DENY')` | NOT NULL | — | Tambah / hapus permission per user |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

Keys: `PRIMARY KEY (id)`,
`UNIQUE uq_user_permission_overrides_user_permission (user_id, permission_id)`.

### 2.3 Tabel cs (11)

> Perbedaan kolom antar tabel entry itu **disengaja** — jangan diseragamkan:
> - Ring 1/2/3: identik (punya `size`, `class`, `material_type`, `product_name`, stop A–F, `reject`, `shift`).
> - DJG: **tanpa** `size`/`class`/`shift`/`reject`/stop A–F; punya `type_product`, `inner_diameter`, `outer_diameter`, `fg`, `metal`, `filler`, `rework`.
> - SE: **tanpa** `product_name`/`material_type`; catatan material bernama **`noted_material`** (bukan `material_noted`).
> - GNM: **tanpa** `product_name`/`material_type`; punya `type_1`, `type_2`.

#### 2.3.1 `tbl_ring_satu` / `tbl_ring_dua` / `tbl_ring_tiga`
`ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | **PK** |
| `nama_operator` | `VARCHAR(255)` | NOT NULL | — | Snapshot nama (di-rewrite ke full_name terkini saat dibaca) |
| `job_description` | `TEXT` | NOT NULL | — | — |
| `noted_jobdesc` | `TEXT` | NULL | NULL | — |
| `so_no` | `VARCHAR(255)` | NOT NULL | — | Nomor SO |
| `material_type` | `VARCHAR(255)` | NOT NULL | — | — |
| `product_name` | `VARCHAR(255)` | NOT NULL | — | — |
| `size` | `VARCHAR(255)` | NOT NULL | — | — |
| `class` | `VARCHAR(255)` | NOT NULL | — | — |
| `thickness` | `VARCHAR(255)` | NULL | NULL | — |
| `noted_size_od_id` | `TEXT` | NULL | NULL | — |
| `time_start` | `TIME` | NOT NULL | — | Jam mulai (TIME-of-day) |
| `time_end` | `TIME` | NOT NULL | — | Jam selesai |
| `time_note` | `TEXT` | NULL | NULL | — |
| `ganti_order_a` | `INT` | NULL | NULL | Stop A (menit) |
| `repair_b` | `INT` | NULL | NULL | Stop B |
| `material_tunggu_c` | `INT` | NULL | NULL | Stop C |
| `operator_d` | `INT` | NULL | NULL | Stop D |
| `maintenance_e` | `INT` | NULL | NULL | Stop E |
| `checking_f` | `INT` | NULL | NULL | Stop F |
| `finish_good_fg` | `INT` | NULL | NULL | Qty finish good |
| `reject` | `INT` | NULL | NULL | Qty reject |
| `shift` | `TINYINT` | NULL | NULL | Shift 1..3 |
| `material_noted` | `TEXT` | NULL | NULL | Catatan material |
| `operator_id` | `INT` | NULL | NULL | **FK → `users(id)` ON DELETE SET NULL** (lihat §2.5) |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | Tanggal/waktu input |

Index: `PRIMARY KEY (id)`, `KEY idx_tbl_ring_satu_operator_id (operator_id)`,
`KEY idx_tbl_ring_satu_created_at (created_at)` (+ `fk_*_operator`).
(`tbl_ring_dua`/`tbl_ring_tiga` sama, nama index menyesuaikan.)

#### 2.3.2 `tbl_djg`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `nama_operator` | `VARCHAR(255)` | NOT NULL | — | — |
| `product_name` | `VARCHAR(255)` | NOT NULL | — | — |
| `so_no` | `VARCHAR(255)` | NOT NULL | — | — |
| `job_description` | `TEXT` | NOT NULL | — | — |
| `type_product` | `VARCHAR(255)` | NOT NULL | — | — |
| `inner_diameter` | `VARCHAR(255)` | NULL | NULL | — |
| `outer_diameter` | `VARCHAR(255)` | NULL | NULL | — |
| `thickness` | `VARCHAR(255)` | NULL | NULL | — |
| `time_start` | `TIME` | NOT NULL | — | — |
| `time_end` | `TIME` | NOT NULL | — | — |
| `time_note` | `TEXT` | NULL | NULL | — |
| `fg` | `INT` | NULL | NULL | Finish good (khusus DJG) |
| `metal` | `VARCHAR(255)` | NULL | NULL | — |
| `filler` | `VARCHAR(255)` | NULL | NULL | — |
| `rework` | `INT` | NULL | NULL | — |
| `noted_jobdesc` | `TEXT` | NULL | NULL | — |
| `noted_size_od_id` | `TEXT` | NULL | NULL | — |
| `material_noted` | `TEXT` | NULL | NULL | — |
| `operator_id` | `INT` | NULL | NULL | **FK → `users(id)` ON DELETE SET NULL** |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |

> DJG **tidak ikut** LHP report (tanpa size/shift/stop), tapi ikut dashboard/all-data/history.

#### 2.3.3 `tbl_se`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `nama_operator` | `VARCHAR(255)` | NOT NULL | — | — |
| `so_no` | `VARCHAR(255)` | NOT NULL | — | — |
| `job_description` | `TEXT` | NOT NULL | — | — |
| `size` | `VARCHAR(255)` | NOT NULL | — | — |
| `class` | `VARCHAR(255)` | NOT NULL | — | — |
| `hoop` | `VARCHAR(255)` | NULL | NULL | — |
| `filler` | `VARCHAR(255)` | NULL | NULL | — |
| `inner_ring` | `VARCHAR(255)` | NULL | NULL | — |
| `outer_ring` | `VARCHAR(255)` | NULL | NULL | — |
| `thickness` | `VARCHAR(255)` | NULL | NULL | — |
| `noted_material` | `TEXT` | NULL | NULL | **Nama khusus SE** |
| `noted_size_od_id` | `TEXT` | NULL | NULL | — |
| `noted_jobdesc` | `TEXT` | NULL | NULL | — |
| `time_start` | `TIME` | NOT NULL | — | — |
| `time_end` | `TIME` | NOT NULL | — | — |
| `time_note` | `TEXT` | NULL | NULL | — |
| `ganti_order_a`..`checking_f` | `INT` | NULL | NULL | Stop A–F (6 kolom) |
| `finish_good_fg` | `INT` | NULL | NULL | — |
| `reject` | `INT` | NULL | NULL | — |
| `shift` | `TINYINT` | NULL | NULL | — |
| `operator_id` | `INT` | NULL | NULL | **FK → `users(id)` ON DELETE SET NULL** |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |

> SE **tidak punya** `material_type`/`product_name`.

#### 2.3.4 `tbl_gnm`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `nama_operator` | `VARCHAR(255)` | NOT NULL | — | — |
| `so_no` | `VARCHAR(255)` | NOT NULL | — | — |
| `job_description` | `TEXT` | NOT NULL | — | — |
| `size` | `VARCHAR(255)` | NOT NULL | — | — |
| `class` | `VARCHAR(255)` | NOT NULL | — | — |
| `type_1` | `VARCHAR(255)` | NULL | NULL | — |
| `type_2` | `VARCHAR(255)` | NULL | NULL | — |
| `thickness` | `VARCHAR(255)` | NULL | NULL | — |
| `material_noted` | `TEXT` | NULL | NULL | — |
| `noted_jobdesc` | `TEXT` | NULL | NULL | — |
| `noted_size_od_id` | `TEXT` | NULL | NULL | — |
| `time_start` | `TIME` | NOT NULL | — | — |
| `time_end` | `TIME` | NOT NULL | — | — |
| `time_note` | `TEXT` | NULL | NULL | — |
| `ganti_order_a`..`checking_f` | `INT` | NULL | NULL | Stop A–F |
| `finish_good_fg` | `INT` | NULL | NULL | — |
| `reject` | `INT` | NULL | NULL | — |
| `shift` | `TINYINT` | NULL | NULL | — |
| `operator_id` | `INT` | NULL | NULL | **FK → `users(id)` ON DELETE SET NULL** |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |

> GNM **tidak ikut** LHP report; ikut dashboard/all-data/history.

#### 2.3.5 `tbl_api_logs`
| Kolom | Tipe | Null | Default |
|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT (PK) |
| `method` | `VARCHAR(10)` | NOT NULL | — |
| `path` | `VARCHAR(512)` | NOT NULL | — |
| `status_code` | `INT` | NOT NULL | — |
| `duration_ms` | `INT` | NOT NULL | — |
| `ip` | `VARCHAR(64)` | NULL | NULL |
| `request_body` | `JSON` | NULL | NULL |
| `response_body` | `JSON` | NULL | NULL |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` |

#### 2.3.6 `tbl_error_logs`
| Kolom | Tipe | Null | Default |
|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT (PK) |
| `message` | `TEXT` | NOT NULL | — |
| `stack` | `TEXT` | NULL | NULL |
| `code` | `VARCHAR(50)` | NULL | NULL |
| `route` | `VARCHAR(255)` | NULL | NULL |
| `method` | `VARCHAR(10)` | NULL | NULL |
| `request_body` | `JSON` | NULL | NULL |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` |

#### 2.3.7 `tbl_audit_logs`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | NOT NULL | AUTO_INCREMENT | PK |
| `table_name` | `VARCHAR(100)` | NOT NULL | — | — |
| `action` | `VARCHAR(10)` | NOT NULL | — | INSERT/UPDATE/DELETE |
| `record_id` | `INT` | NULL | NULL | — |
| `old_data` | `JSON` | NULL | NULL | — |
| `new_data` | `JSON` | NULL | NULL | — |
| `actor` | `VARCHAR(255)` | NULL | NULL | Nama pelaku (snapshot, **bukan** FK) |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |

#### 2.3.8 `cs_kode_lhp`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `area` | `VARCHAR(10)` | NOT NULL | — | `RING_1/2/3`, `SE` — **PK** |
| `kode` | `VARCHAR(40)` | NOT NULL | — | **PK** |
| `size_norm` | `VARCHAR(60)` | NOT NULL | `''` | **PK** |
| `proses` | `VARCHAR(30)` | NOT NULL | `''` | **PK** |
| `nama_mc` | `VARCHAR(60)` | NOT NULL | — | — |
| `size` | `VARCHAR(60)` | NOT NULL | `''` | — |
| `class_name` | `VARCHAR(60)` | NULL | NULL | — |
| `st` | `DECIMAL(10,6)` | NULL | NULL | Standard time |
| `source` | `VARCHAR(20)` | NOT NULL | `'import'` | `import`/`manual`/`seed_meta` |
| `is_active` | `TINYINT(1)` | NOT NULL | `1` | Baris `seed_meta` selalu 0 |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

`PRIMARY KEY (area, kode, size_norm, proses)` (komposit 4 kolom),
`KEY idx_kode_lhp_lookup (area, nama_mc, size_norm, proses)`.

#### 2.3.9 `cs_mesin_alias`
| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `area` | `VARCHAR(10)` | NOT NULL | — | **PK** |
| `jobdesc_norm` | `VARCHAR(80)` | NOT NULL | — | **PK** (uppercase, whitespace rapat) |
| `nama_mc` | `VARCHAR(60)` | NOT NULL | — | Boleh `''` (draft) |
| `is_confirmed` | `TINYINT(1)` | NOT NULL | `0` | 1=terkonfirmasi |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

`PRIMARY KEY (area, jobdesc_norm)`.

### 2.4 Unifikasi tipe id (WAJIB untuk FK)

Saat ini:
- `auth_db`: semua `id`/FK = **`INT UNSIGNED`**.
- `cs_db`: semua `id` = **signed `INT`**, `operator_id` = signed `INT`.

MySQL mensyaratkan tipe FK **identik** (tipe + signedness). Maka **semua id
diseragamkan ke signed `INT`** (searah dengan csServices, yang memang mengonversi
UNSIGNED→signed karena UNSIGNED dipetakan ke BigInt di Prisma dan merusak JSON).

```sql
-- Drop FK dulu (MySQL menolak ALTER kolom yang terlibat FK), lalu alter, lalu re-add.
ALTER TABLE users DROP FOREIGN KEY fk_users_role;
ALTER TABLE role_permissions DROP FOREIGN KEY fk_role_permissions_role;
ALTER TABLE role_permissions DROP FOREIGN KEY fk_role_permissions_permission;
ALTER TABLE user_permission_overrides DROP FOREIGN KEY fk_user_permission_overrides_user;
ALTER TABLE user_permission_overrides DROP FOREIGN KEY fk_user_permission_overrides_permission;

ALTER TABLE roles   MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT;
ALTER TABLE users   MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT;
ALTER TABLE users   MODIFY COLUMN role_id INT NOT NULL;
ALTER TABLE permissions MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT;
ALTER TABLE role_permissions MODIFY COLUMN role_id INT NOT NULL;
ALTER TABLE role_permissions MODIFY COLUMN permission_id INT NOT NULL;
ALTER TABLE user_permission_overrides MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT;
ALTER TABLE user_permission_overrides MODIFY COLUMN user_id INT NOT NULL;
ALTER TABLE user_permission_overrides MODIFY COLUMN permission_id INT NOT NULL;

ALTER TABLE users ADD CONSTRAINT fk_users_role
  FOREIGN KEY (role_id) REFERENCES roles (id);
ALTER TABLE role_permissions ADD CONSTRAINT fk_role_permissions_role
  FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE;
ALTER TABLE role_permissions ADD CONSTRAINT fk_role_permissions_permission
  FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE;
ALTER TABLE user_permission_overrides ADD CONSTRAINT fk_user_permission_overrides_user
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;
ALTER TABLE user_permission_overrides ADD CONSTRAINT fk_user_permission_overrides_permission
  FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE;
```

> Pada DB baru, tulis DDL `roles.id`, `users.id`, `users.role_id`, `permissions.id`,
> dll. **langsung sebagai signed `INT`** — blok di atas hanya untuk konversi DB lama.

### 2.5 Relasi FK baru: `operator_id` → `users(id)`

**Sebelumnya**: `operator_id` hanya kolom angka tanpa FK (relasi lintas-database
tidak mungkin, karena `users` ada di `auth_db` dan entry di `cs_db`).
**Setelah satu database**: relasi bisa ditegakkan sebagai FK nyata.

Enam tabel produksi punya `operator_id` yang merujuk ke pembuat entry:

```sql
ALTER TABLE tbl_ring_satu ADD CONSTRAINT fk_ring_satu_operator
  FOREIGN KEY (operator_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE tbl_ring_dua ADD CONSTRAINT fk_ring_dua_operator
  FOREIGN KEY (operator_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE tbl_ring_tiga ADD CONSTRAINT fk_ring_tiga_operator
  FOREIGN KEY (operator_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE tbl_djg ADD CONSTRAINT fk_djg_operator
  FOREIGN KEY (operator_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE tbl_se ADD CONSTRAINT fk_se_operator
  FOREIGN KEY (operator_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE tbl_gnm ADD CONSTRAINT fk_gnm_operator
  FOREIGN KEY (operator_id) REFERENCES users (id) ON DELETE SET NULL;
```

**Mengapa `ON DELETE SET NULL` (bukan CASCADE / RESTRICT)?**
- **CASCADE** salah: menghapus user akan **menghapus data produksi historis** — tidak boleh.
- **RESTRICT** menyulitkan: `DELETE /api/auth/user` akan gagal selama user masih punya entry.
- **SET NULL** tepat: data produksi **tetap ada**, `operator_id` jadi NULL (pembuat tak
  dikenal), dan `nama_operator` (snapshot) **tetap menyimpan nama** historis.

Konsekuensi yang harus dijaga di kode:
1. `GET /recent-history/me` memfilter `operator_id = req.user.id` — baris dengan
   `operator_id IS NULL` (pasca-hapus user) tidak akan muncul; ini sudah perilaku lama.
2. Resolusi nama operator (`operator-name.service`) tetap fallback ke snapshot
   `nama_operator` bila `operator_id` NULL / user tak ada.
3. `INSERT` entry memakai `operator_id = req.user.id` yang **valid** (dari token) →
   FK tidak akan gagal. Bila token user sudah dihapus, FK `INSERT` gagal → tangani
   sebagai 401/403, bukan 500.

> `tbl_audit_logs.actor` **tidak** dijadikan FK: isinya nama snapshot (string),
> bukan id, dan baris audit harus bertahan walau user dihapus.

**Catatan opsional** — relasi tambahan yang bisa ditambahkan bila diinginkan:
- Tidak ada kolom lain di tabel cs yang menyimpan id user. `cs_kode_lhp`/`cs_mesin_alias`
  adalah master (bukan milik user), jadi tidak ada FK user di sana.
- Bila ingin melacak "siapa yang membuat baris master", perlu **menambah kolom baru**
  (mis. `created_by INT NULL` + FK) — di luar cakupan migrasi minimal ini.

### 2.6 Urutan pembuatan (DDL gabungan)

Agar FK tidak gagal, buat tabel **auth lebih dulu**, baru tabel cs:

1. `roles` → `users` (FK ke roles) → `permissions` → `role_permissions` → `user_permission_overrides`.
2. `tbl_ring_satu`/`ring_dua`/`ring_tiga`/`djg`/`se`/`gnm` (FK ke `users`).
3. `tbl_api_logs`/`error_logs`/`audit_logs`.
4. `cs_kode_lhp` → `cs_mesin_alias`.
5. Seed: roles, permissions, role_permissions, admin, `cs_kode_lhp`, `cs_mesin_alias`.

### 2.7 Seed (tetap idempotent)

| Seed | Sumber | Jumlah | Catatan |
|---|---|---|---|
| `roles` | `DEFAULT_ROLES` | 2 | `ADMIN`, `OPERATOR` — `INSERT IGNORE` |
| `permissions` | `DEFAULT_PERMISSIONS` | 11 | `INSERT IGNORE` |
| `role_permissions` | `DEFAULT_ROLE_PERMISSIONS` | 11+2 | `INSERT IGNORE` |
| admin user | `SEED_ADMIN_*` env | 1 | hanya bila username belum ada |
| `cs_kode_lhp` | `kode-lhp.data.ts` | ~2.974 | digest sha256, baris `seed_meta` tersembunyi |
| `cs_mesin_alias` | `mesin-alias.data.ts` | 58 | chunked upsert |

Pruning: `ORPHANED_PERMISSION_CODES` (12 code) dihapus; role di luar `DEFAULT_ROLES`
dihapus **hanya bila tanpa user**.

---

## 3. Daftar Endpoint Gabungan

Satu aplikasi Next.js melayani **dua prefix**:
- **`/api/auth/*`** — 19 endpoint (grup auth; envelope `{status,...}`).
- **`/api/cs/produksi/*`** — 45 endpoint produksi/LHP/logs (envelope **flat**),
  plus satu `/health` gabungan.

### 3.1 Grup Auth — `/api/auth/*` (19 endpoint)

| # | Method | Path eksternal | Auth | Sukses |
|---|---|---|---|---|
| 1 | GET | `/api/auth/health` → *(gabung ke `/health`)* | Public | 200 |
| 2 | POST | `/api/auth/user/login` | Public | 200 |
| 3 | POST | `/api/auth/user/now/refresh` | Public | 200 |
| 4 | GET | `/api/auth/user/now` | Bearer | 200 |
| 5 | PATCH | `/api/auth/user/now` | Bearer | 200 |
| 6 | DELETE | `/api/auth/user/now` | Bearer | 200 |
| 7 | POST | `/api/auth/user` | `users:manage` | 201 |
| 8 | GET | `/api/auth/user` (`?user_id=` opsional) | `users:manage` | 200 |
| 9 | PATCH | `/api/auth/user?id=` | `users:manage` | 200 |
| 10 | DELETE | `/api/auth/user?id=` | `users:manage` | 200 |
| 11 | GET | `/api/auth/user/directory` | `users:read` | 200 |
| 12 | GET | `/api/auth/user/permission-overrides?user_id=` | `users:manage` | 200 |
| 13 | PUT | `/api/auth/user/permission-overrides?user_id=` | `users:manage` | 200 |
| 14 | GET | `/api/auth/role` | Bearer | 200 |
| 15 | POST | `/api/auth/role` | `roles:manage` | 201 |
| 16 | PATCH | `/api/auth/role?id=` | `roles:manage` | 200 |
| 17 | DELETE | `/api/auth/role?id=` | `roles:manage` | 200 |
| 18 | GET | `/api/auth/permission` | Bearer | 200 |
| 19 | PUT | `/api/auth/permission/role?id=` | `roles:manage` | 200 |

> Detail payload/response per endpoint: lihat [`auth-backend.md`](auth-backend.md) §4.

### 3.2 Grup CS — `/api/cs/produksi/*` (45 endpoint)

`{module}` ∈ `ring-satu | ring-dua | ring-tiga | djg | se | gnm`.

| Method | Path eksternal | Permission | Rate limit |
|---|---|---|---|
| POST | `/api/cs/produksi/{module}` | `production:entry:create` | global |
| GET | `/api/cs/produksi/{module}` | `dashboard:access` | global |
| PUT | `/api/cs/produksi/{module}/{id}` | `production:entry:update` | global |
| DELETE | `/api/cs/produksi/{module}/{id}` | `production:entry:delete` | global |
| GET | `/api/cs/produksi/dashboard/stats` | `dashboard:access` | global |
| GET | `/api/cs/produksi/dashboard/all-data` | `dashboard:access` | **heavy** |
| GET | `/api/cs/produksi/lhp` | `lhp:read` (+area) | global |
| GET | `/api/cs/produksi/lhp/export` | `lhp:read` (+area) | **heavy** |
| GET | `/api/cs/produksi/lhp/master-catalog` | `production:entry:create` | global |
| GET | `/api/cs/produksi/lhp/master/kode` | `lhp:master:read` (+area) | global |
| POST | `/api/cs/produksi/lhp/master/kode` | `lhp:master:manage` (+area) | global |
| PUT | `/api/cs/produksi/lhp/master/kode` | `lhp:master:manage` (+area) | global |
| DELETE | `/api/cs/produksi/lhp/master/kode` | `lhp:master:manage` (+area) | global |
| GET | `/api/cs/produksi/lhp/master/mesin-alias` | `lhp:master:read` (+area) | global |
| POST | `/api/cs/produksi/lhp/master/mesin-alias` | `lhp:master:manage` (+area) | global |
| PUT | `/api/cs/produksi/lhp/master/mesin-alias` | `lhp:master:manage` (+area) | global |
| GET | `/api/cs/produksi/lhp/master/nama-mc` | `lhp:master:read` (+area) | global |
| GET | `/api/cs/produksi/lhp/master/jobdesc-options` | `production:entry:access` | global |
| GET | `/api/cs/produksi/lhp/efficiency/entities` | `lhp:read` (+area) | **heavy** |
| GET | `/api/cs/produksi/lhp/efficiency/daily` | `lhp:read` (+area) | **heavy** |
| GET | `/api/cs/produksi/lhp/efficiency/recap` | `lhp:read` (+area) | **heavy** |
| GET | `/api/cs/produksi/recent-history/me` | *(authenticate saja)* | global |
| GET | `/api/cs/produksi/logs` | `dashboard:access` | **heavy** |
| GET | `/api/cs/produksi/logs/errors` | `dashboard:access` | **heavy** |
| GET | `/api/cs/produksi/logs/audit` | `dashboard:access` | **heavy** |

> (+ area-scope foreman) = `enforceLhpArea`. Detail payload/response: lihat
> [`csServices.md`](csServices.md) §2.

### 3.3 Health gabungan

Dua `/health` lama (auth + cs) menjadi **satu**:

```json
GET /health  →  { "status": 200, "message": "OK" }
```

### 3.4 Ringkasan jumlah

| Grup | Jumlah |
|---|---|
| Auth (`/api/auth/*`) | 19 |
| CS (`/api/cs/produksi/*`) | 45 |
| Health gabungan | 1 |
| **Total** | **65** (64 endpoint unik + 1 health) |

---

## 4. Kontrak yang Harus Dipertahankan

### 4.1 Envelope response — DUA gaya (jangan diseragamkan)

| Grup | Sukses | Error |
|---|---|---|
| **Auth** | `{ status, data, message? }` (+ `pagination?`) | `{ status, message, errors? }` |
| **CS** | **flat**: `{ data, pagination }`, `{ data }`, `{ message }` | `{ message, errors? }` (controller) atau `{ status, message }` (error handler) |

> `docs/openapi.yml` csServices mengklaim `{status,data}` — **salah**; ikuti kode
> aktual (flat) agar dashboard/entry tidak pecah.

### 4.2 Pagination
`{ page, pageSize, total, totalPages }` dengan `totalPages = max(1, ceil(total/pageSize))`.
Default `pageSize` berbeda: 15 (produksi/LHP), 20 (efisiensi), 15 (master),
20 (auth user/role), 100 (auth directory). Log memakai **keyset**
(`{ data, count, cursor: { beforeId, afterId, nextBeforeId } }`).

### 4.3 JWT & permission (tetap shared, kini satu app)
- Access token klaim: `{ sub, username, role_id, role_name, permissions[] }`, HS256, `15m`.
- Refresh token klaim: `{ sub }`, `7d`.
- `permissions` efektif = `(role codes ∪ ALLOW) − DENY`, disnapshot ke token saat
  login/refresh.
- Guard `requirePermission`: bypass bila `role_name === 'ADMIN'` **atau** ada `*`.
- **11 permission code** bawaan; **2 role** default (ADMIN semua, OPERATOR 2 code).
- Karena kini satu app, **satu** `JWT_ACCESS_SECRET` (tidak ada lagi risiko mismatch
  antar-service).

### 4.4 Foreman area scoping (tetap)
`FOREMAN_RING_1/2/3/SE/DJG` → `RING_1/2/3/SE/DJG`; hanya menggating endpoint LHP &
master (kecuali `master-catalog` & `jobdesc-options`). `FOREMAN_DJG` efektif tidak
bisa baca area LHP mana pun (DJG bukan area LHP).

---

## 5. Catatan Migrasi Penting

1. **Urutan DDL**: auth dulu (agar FK `operator_id` valid), lalu cs.
2. **Tipe id**: signed `INT` di semua tempat (lihat §2.4) — prasyarat FK.
3. **`operator_id` FK = `ON DELETE SET NULL`** (bukan CASCADE) — jangan sampai
   menghapus data produksi saat user dihapus.
4. **Snapshot `nama_operator` tetap dipertahankan** — nama historis hidup walau
   `operator_id` jadi NULL.
5. **Nama kolom material beda**: ring/djg/gnm = `material_noted`, SE = `noted_material`.
6. **PK komposit** `cs_kode_lhp (area,kode,size_norm,proses)` &
   `cs_mesin_alias (area,jobdesc_norm)` — PUT/DELETE via key di body, bukan id.
7. **Baris `seed_meta`** (`cs_kode_lhp`) selalu disembunyikan dari pembacaan.
8. **DJG & GNM tidak ikut LHP** (LHP hanya RING_1/2/3/SE); keduanya ikut dashboard/history.
9. **`time_start`/`time_end` = `TIME`** (jam-of-day); tanggal di `created_at`.
10. **`jamProduksi` dalam MENIT** (disengaja), `jamKerja` dalam jam.
11. **Seed idempotent** digest sha256; baris `manual` tak boleh tertimpa reseed.
12. **Envelope tetap dua gaya** (§4.1) & **path eksternal dipertahankan** agar klien lama jalan.
13. **Rate limit** heavy pada `all-data`, `lhp/export`, `lhp/efficiency/*`, `logs*`.
14. **`recent-history/me` tanpa permission** (cukup terautentikasi).
15. **`DELETE /api/auth/user`** kini aman terhadap data produksi: entry tetap ada,
    `operator_id` → NULL (berkat SET NULL), `nama_operator` tetap.

---

## Ringkasan

- **Satu database `jfi_db`** berisi **16 tabel** (5 auth + 11 cs).
- **Relasi baru**: `tbl_ring_satu/dua/tiga`, `tbl_djg`, `tbl_se`, `tbl_gnm`
  `.operator_id` → **FK** `users(id)` **ON DELETE SET NULL**.
- **Unifikasi tipe id** ke signed `INT` (prasyarat FK).
- **65 endpoint** (19 auth + 45 cs + 1 health) di satu aplikasi Next.js.
- **Kontrak dipertahankan**: dua gaya envelope, path `/api/auth/*` &
  `/api/cs/produksi/*`, shared JWT, permission code, foreman scoping.
- Detail per grup: [`auth-backend.md`](auth-backend.md),
  [`csServices.md`](csServices.md).
