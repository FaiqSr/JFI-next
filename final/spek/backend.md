# Spesifikasi Backend — Aplikasi JFI (Next.js)

> **Spesifikasi implementasi** untuk backend gabungan (auth + csServices) sebagai
> bagian dari satu aplikasi Next.js. Dokumen ini **preskriptif** (apa yang harus
> dibangun), diturunkan dari [`../backend/backend-gabungan.md`](../referensi/backend-gabungan.md).
>
> Baca dulu [`../KONTEKS.md`](../KONTEKS.md) untuk konteks proyek & keputusan bersama.

---

## 1. Tujuan & Scope

Bangun **satu backend** di dalam aplikasi Next.js yang menggabungkan dua service
Express lama:

| Service lama | Peran | Yang harus diimplementasi ulang |
|---|---|---|
| `auth-backend` | user, role, permission, JWT | 5 tabel + 19 endpoint |
| `csServices` | produksi, LHP, master, log, dashboard | 11 tabel + 45 endpoint |

**In-scope:** semua endpoint auth + cs + health, migrasi & seed, auth/JWT, permission
guard, foreman scoping, rate limiting, logging.
**Out-of-scope:** UI frontend (lihat [`frontend.md`](frontend.md)).

**Target hasil:** seluruh endpoint lama berfungsi identik (kontrak wire sama) di atas
**satu database** `jfi_db`, dengan **relasi FK** `operator_id` → `users.id`.

---

## 2. Arsitektur

- **Next.js App Router**, API sebagai **Route Handlers** di `app/api/**/route.ts`.
- **Akses DB:** `mysql2/promise` pool, **raw SQL** dengan named placeholder (`:name`).
  Tidak pakai ORM.
- **Validasi:** `zod` (DTO body + query).
- **Layering (wajib, mengikuti kode lama):** `route handler → controller → service → repo`.
  - `repo/` — query SQL (nama tabel/kolom literal, tidak pernah dari input user).
  - `service/` — logika domain (create/list/update/delete, LHP, efisiensi).
  - `controller/` — parse input, panggil service, bentuk response.
- **Auth:** JWT HS256; verifikasi di middleware guard.
- **Rate limiting:** global + heavy (untuk endpoint berat).

### Struktur folder usulan

```
lib/
├── db.ts                     # pool mysql2 (satu DB jfi_db)
├── env.ts                    # validasi env (zod)
├── auth/
│   ├── jwt.ts                # sign/verify access+refresh
│   ├── password.ts           # bcrypt (SALT_ROUNDS=10)
│   └── guard.ts              # authenticate + requirePermission + enforceLhpArea
├── validation/               # zod DTO (pindahan lib/validation + schemas)
├── lhp/                      # calc, efficiency, shift, size, kode
├── pagination.ts  area.ts  date-filter.ts  logger.ts  rate-limit.ts
├── migrate.ts                # DDL idempotent + seed
└── seed/                     # kode-lhp.data, mesin-alias.data

app/api/
├── auth/…                    # 19 endpoint (envelope {status,data})
└── cs/produksi/…             # 45 endpoint (envelope flat)
```

---

## 3. Konfigurasi (Environment)

| Variabel | Default | Wajib | Keterangan |
|---|---|---|---|
| `NODE_ENV` | `development` | — | `development\|production\|test` |
| `DB_HOST` | `127.0.0.1` | — | Host MySQL |
| `DB_PORT` | `3306` | — | Port MySQL |
| `DB_USER` | — | **ya** | User MySQL |
| `DB_PASSWORD` | — | **ya** | Password MySQL |
| `DB_NAME` | `jfi_db` | — | **Satu** database |
| `JWT_ACCESS_SECRET` | — | **ya** | Access token (HS256) |
| `JWT_REFRESH_SECRET` | — | **ya** | Refresh token |
| `ACCESS_TOKEN_EXPIRES_IN` | `15m` | — | Masa berlaku access |
| `REFRESH_TOKEN_EXPIRES_IN` | `7d` | — | Masa berlaku refresh |
| `TRUST_PROXY` / `TRUST_PROXY_HOPS` | `1` | — | Jumlah hop proxy dipercaya |
| `RATE_LIMIT_WINDOW_MS` | `900000` | — | Jendela rate limit (15 mnt) |
| `RATE_LIMIT_MAX` | `300` | — | Max req/IP/jendela |
| `RATE_LIMIT_HEAVY_MAX` | `30` | — | Max endpoint berat |
| `RATE_LIMIT_DISABLED` | `false` | — | Matikan limiter |
| `LOG_LEVEL` | `info` | — | Gating log |
| `DISABLE_REQUEST_LOG` | `false` | — | Matikan tulis `tbl_api_logs` |
| `API_LOG_BODIES` | `false` | — | Simpan body request/response |
| `LHP_SCAN_CAP` | `20000` | — | Cap scan sumber LHP |
| `SEED_ADMIN_USERNAME` | `admin` | — | Seed admin |
| `SEED_ADMIN_PASSWORD` | `admin12345` | — | Seed admin |
| `SEED_ADMIN_FULL_NAME` | `Administrator` | — | Seed admin |

> Karena kini satu app, **tidak ada lagi** risiko mismatch `JWT_ACCESS_SECRET`
> antar-service (sebelumnya auth-backend vs csServices harus sama).

---

## 4. Database (satu DB `jfi_db`)

Charset `utf8mb4`, collation `utf8mb4_unicode_ci`, `ENGINE=InnoDB`.

### 4.1 Daftar tabel (16)

| # | Tabel | Grup |
|---|---|---|
| 1 | `roles` | auth |
| 2 | `users` | auth |
| 3 | `permissions` | auth |
| 4 | `role_permissions` | auth |
| 5 | `user_permission_overrides` | auth |
| 6–11 | `tbl_ring_satu`, `tbl_ring_dua`, `tbl_ring_tiga`, `tbl_djg`, `tbl_se`, `tbl_gnm` | cs entry |
| 12–14 | `tbl_api_logs`, `tbl_error_logs`, `tbl_audit_logs` | cs log |
| 15 | `cs_kode_lhp` | cs master |
| 16 | `cs_mesin_alias` | cs master |

**DDL lengkap (kolom, tipe, index, PK):** lihat
[`../backend/backend-gabungan.md`](../referensi/backend-gabungan.md) §2.

### 4.2 Unifikasi tipe id (WAJIB)

Semua `id`/FK = **signed `INT`** (bukan `INT UNSIGNED`) agar FK bisa dibuat & agar
tidak jadi BigInt di JSON. Pada DB baru, tulis DDL langsung signed `INT`.
Konversi DB lama (drop FK → MODIFY → re-add FK): lihat backend-gabungan.md §2.4.

### 4.3 Relasi FK `operator_id` → `users(id)`

Enam tabel produksi (`tbl_ring_satu`, `tbl_ring_dua`, `tbl_ring_tiga`, `tbl_djg`,
`tbl_se`, `tbl_gnm`) wajib punya FK:

```sql
FOREIGN KEY (operator_id) REFERENCES users (id) ON DELETE SET NULL
```

**Alasan `SET NULL` (bukan CASCADE/RESTRICT):** menghapus user **tidak boleh**
menghapus data produksi; `nama_operator` (snapshot) tetap menyimpan nama historis.
Detail: backend-gabungan.md §2.5.

### 4.4 Urutan pembuatan tabel

Auth dulu (agar FK `operator_id` valid), lalu cs:
`roles → users → permissions → role_permissions → user_permission_overrides →
tbl_* entry → tbl_* log → cs_kode_lhp → cs_mesin_alias`.

### 4.5 Migrasi & seed (idempotent)

- Semua DDL `CREATE TABLE IF NOT EXISTS`; tiap `ALTER`/`DROP` dijaga cek
  `information_schema` (helper `columnExists`/`indexExists`/`constraintExists`).
- Migrasi auto-run saat boot.
- **Seed** (idempotent):

| Seed | Sumber | Jumlah |
|---|---|---|
| roles | `DEFAULT_ROLES` | 2 (`ADMIN`, `OPERATOR`) |
| permissions | `DEFAULT_PERMISSIONS` | 11 |
| role_permissions | `DEFAULT_ROLE_PERMISSIONS` | 13 assignment |
| admin user | `SEED_ADMIN_*` | 1 (bila belum ada) |
| `cs_kode_lhp` | `kode-lhp.data.ts` | ~2.974 (digest sha256, baris `seed_meta` tersembunyi) |
| `cs_mesin_alias` | `mesin-alias.data.ts` | 58 (chunked upsert) |

- Pruning: `ORPHANED_PERMISSION_CODES` (12) dihapus; role di luar `DEFAULT_ROLES`
  dihapus **hanya bila tanpa user**.

---

## 5. Kontrak API

### 5.1 Envelope response — DUA gaya (jangan diseragamkan)

| Grup | Sukses | Error |
|---|---|---|
| **Auth** (`/api/auth/*`) | `{ status, data, message? }` (+ `pagination?`) | `{ status, message, errors? }` |
| **CS** (`/api/cs/produksi/*`) | **flat**: `{ data, pagination }`, `{ data }`, `{ message }`, `{ area, machines }` | `{ message, errors? }` (controller) atau `{ status, message }` (error handler) |

> **Penting:** `docs/openapi.yml` csServices mengklaim `{status,data}` tetapi kode
> aktual **flat**. Ikuti kode aktual agar dashboard/entry tidak pecah.

### 5.2 Pagination

Offset-based: `{ page, pageSize, total, totalPages }`,
`totalPages = max(1, ceil(total/pageSize))`.
Default `pageSize`: 15 (produksi/LHP), 20 (efisiensi), 15 (master), 20 (auth
user/role), 100 (auth directory). Cap `pageSize`: 100 (kecuali efisiensi 200).
Log memakai **keyset**: `{ data, count, cursor: { beforeId, afterId, nextBeforeId } }`.

### 5.3 Auth & JWT

- Header: `Authorization: Bearer <accessToken>`.
- **Access token** klaim: `{ sub, username, role_id, role_name, permissions[] }`,
  HS256, `15m`.
- **Refresh token** klaim: `{ sub }`, `7d`. Stateless (tanpa rotasi/revokasi).
- `permissions` efektif = `(role codes ∪ override ALLOW) − override DENY`,
  disnapshot ke token saat login/refresh.
- **Guard `requirePermission(...codes)`:** lolos bila `role_name === 'ADMIN'`
  **atau** `permissions.includes('*')` **atau** punya salah satu kode; selain itu 403.
- Token legacy (klaim `role` saja, tanpa `permissions`) harus tetap diterima
  (`role_name` fallback dari `role`, `permissions` default `[]`).

### 5.4 Permission code (11) & role default (2)

`production:entry:access`, `production:entry:create`, `production:entry:delete`,
`production:entry:update`, `dashboard:access`, `lhp:read`, `lhp:master:read`,
`lhp:master:manage`, `users:manage`, `roles:manage`, `users:read`.

| Role | Permission |
|---|---|
| `ADMIN` | semua 11 (juga bypass guard via `role_name`) |
| `OPERATOR` | `production:entry:access`, `production:entry:create` |

### 5.5 Foreman area scoping

`FOREMAN_RING_1/2/3/SE/DJG` → `RING_1/2/3/SE/DJG`. Menggating **endpoint LHP & master**
(kecuali `master-catalog` & `jobdesc-options` yang sengaja loose). `FOREMAN_DJG` efektif
tidak bisa baca area LHP mana pun. ADMIN/`*` dikecualikan. Pelanggaran → 403.

### 5.6 Kode status

`200, 201, 400, 401, 403, 404, 409, 429, 500`.

---

## 6. Daftar Endpoint

### 6.1 Auth — `/api/auth/*` (19)

| # | Method | Path | Auth | Sukses |
|---|---|---|---|---|
| 1 | GET | `/api/auth/health` → *(gabung `/health`)* | Public | 200 |
| 2 | POST | `/api/auth/user/login` | Public | 200 |
| 3 | POST | `/api/auth/user/now/refresh` | Public | 200 |
| 4 | GET | `/api/auth/user/now` | Bearer | 200 |
| 5 | PATCH | `/api/auth/user/now` | Bearer | 200 |
| 6 | DELETE | `/api/auth/user/now` | Bearer | 200 |
| 7 | POST | `/api/auth/user` | `users:manage` | 201 |
| 8 | GET | `/api/auth/user` (`?user_id=`) | `users:manage` | 200 |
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

> Detail payload/response per endpoint: [`../backend/auth-backend.md`](../referensi/auth-backend.md) §4.

### 6.2 CS — `/api/cs/produksi/*` (45)

`{module}` ∈ `ring-satu | ring-dua | ring-tiga | djg | se | gnm`.

| Method | Path | Permission | Rate limit |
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

> (+area) = `enforceLhpArea`. Detail payload/response: [`../backend/csServices.md`](../referensi/csServices.md) §2.

### 6.3 Health gabungan

```json
GET /health  →  { "status": 200, "message": "OK" }
```

---

## 7. Validasi (zod) — aturan kunci

- **Field tak terdeklarasi ditolak** (body strict; key tak dikenal dihapus/di-reject).
- **Waktu** `timeStart`/`timeEnd`: regex `^(?:[01]?\d|2[0-3])[.:][0-5]\d$`,
  dinormalisasi ke `HH:MM`.
- **`shift`** wajib (min 1, max 2) untuk Ring/SE/GNM; **DJG tanpa `shift`**.
- **`superRefine` note wajib** bila select bernilai `"Tidak Ada Pilihan"`:
  Ring (jobdesc→notedJobdesc; product/material→materialNoted; thickness→notedSizeOdId),
  SE (jobdesc; hoop/filler/IR/OR/thickness→notedMaterial),
  DJG (jobdesc; typeProduct/thickness→notedSizeOdId; metal/filler→materialNoted),
  GNM (jobdesc; type1/type2/thickness→notedSizeOdId).
- **Efisiensi**: `month` tidak boleh digabung `dateFrom`/`dateTo`; `recap` wajib `month`;
  `entities`/`daily` wajib `month` ATAU (`dateFrom`+`dateTo`); `daily` wajib `entityKey`.

---

## 8. Rate limiting & logging

- **Global limiter** di semua route; **heavy limiter** di: `dashboard/all-data`,
  `lhp/export`, `lhp/efficiency/*`, `logs*`.
- **`tbl_api_logs`**: ditulis fire-and-forget tiap response (metadata saja;
  body hanya bila `API_LOG_BODIES=true`, dengan redaksi field sensitif).
- **`tbl_error_logs`**: error tak terduga (500).
- **`tbl_audit_logs`**: INSERT/UPDATE/DELETE.

---

## 9. Kriteria Penerimaan (Definition of Done)

- [ ] Semua 65 endpoint berfungsi dengan **kontrak wire identik** (envelope, status, pesan).
- [ ] Satu database `jfi_db` dengan 16 tabel + FK `operator_id → users.id` (SET NULL).
- [ ] Login → access/refresh token; `permissions` efektif benar (role ∪ ALLOW − DENY).
- [ ] Guard: 401 tanpa token, 403 tanpa permission, ADMIN/`*` bypass.
- [ ] Foreman scoping area LHP benar (termasuk `FOREMAN_DJG` diblokir).
- [ ] Migrasi idempotent (boot berulang aman); seed roles/permissions/admin/kode_lhp/mesin_alias.
- [ ] Hapus user **tidak** menghapus data produksi (`operator_id` → NULL, `nama_operator` tetap).
- [ ] Pagination & default pageSize sesuai per grup.
- [ ] Heavy limiter aktif di endpoint berat.
- [ ] Endpoint LHP/efisiensi menghasilkan angka yang sama dengan kode lama.

---

## 10. Referensi

- [`../referensi/backend-gabungan.md`](../referensi/backend-gabungan.md) — DB gabungan + FK + endpoint (sumber utama).
- [`../referensi/csServices.md`](../referensi/csServices.md) — detail API produksi/LHP.
- [`../referensi/auth-backend.md`](../referensi/auth-backend.md) — detail auth/JWT/permission.
- [`../KONTEKS.md`](../KONTEKS.md) — konteks proyek & keputusan.
- [`../referensi/RENCANA-MIGRASI.md`](../referensi/RENCANA-MIGRASI.md) — strategi bertahap.
