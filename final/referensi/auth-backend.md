# Auth Backend — Referensi Migrasi ke Next.js

> **Sumber kebenaran** untuk menulis ulang auth service (`auth-backend`) di Next.js.
> Dokumen ini hasil analisis langsung terhadap kode sumber repo `auth-backend/` di
> monorepo `JFI-Backend`. Semua kutipan nilai (permission code, default role, DDL
> kolom) diambil persis dari kode.
>
> Repo sumber: `auth-backend/` (Express 5 + TypeScript + MySQL, raw SQL via `mysql2/promise`).
> Database: **`auth_db`** (MySQL 8). Layanan ini adalah **source of truth katalog
> role/permission** dan **penandatangan JWT** yang tokennya juga diverifikasi `csServices`.

---

## 1. Ringkasan Arsitektur

| Aspek | Nilai |
|---|---|
| Framework | Express 5 + TypeScript (strict) |
| Database | MySQL 8, db `auth_db`, `mysql2/promise` pool (`connectionLimit: 10`, `namedPlaceholders: true`) |
| Validasi | Zod (middleware `validate`) |
| Password | `bcrypt`, **`SALT_ROUNDS = 10`** |
| Token | JWT (`jsonwebtoken`), access + refresh, algoritma default **HS256** |
| Akses | Permission-based (PBAC), bukan role-based. Guard `requirePermission(code)` |
| Layering | `route → controller → service → model` (raw SQL di model) |
| Port internal | `3000` (dev) / `3001` (compose) |
| Prefix eksternal | `/api/auth/` (nginx mem-*strip* prefix → internal `/user`, `/role`, `/permission`, `/health`) |

**Pemetaan path:** nginx `location /api/auth/ { proxy_pass http://authBackend/; }`
menghapus prefix `/api/auth`. Jadi `POST /api/auth/user/login` (eksternal) → `POST /user/login`
(internal Express). Request ke `/api/auth` (tanpa slash) di-`301` ke `/api/auth/`.

Bootstrap (`src/index.ts`), urutan:
`ensureDatabase()` → `checkDbConnection()` → `runMigrations()` → `seedAdmin()` → `app.listen`.
`seedAdmin()` memanggil `runMigrations()` lagi (idempoten, redundant tapi aman).

---

## 2. Struktur Database (`auth_db`)

Seluruh DDL dibuat **idempoten** di `src/db/migrate.ts` dengan `CREATE TABLE IF NOT EXISTS`,
dan semua langkah `ALTER` dijaga cek `information_schema` (`columnExists` / `indexExists` /
`constraintExists`). Semua tabel memakai `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.
Database dibuat oleh `ensureDatabase()` (`src/db/create-db.ts`) dengan
`CREATE DATABASE IF NOT EXISTS` charset `utf8mb4` collate `utf8mb4_unicode_ci`.

**Daftar tabel (5):** `roles`, `users`, `permissions`, `role_permissions`,
`user_permission_overrides`.

### 2.1 `roles`

| Kolom | Tipe | NULL | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT UNSIGNED` | NOT NULL | `AUTO_INCREMENT` | **PK** |
| `name` | `VARCHAR(50)` | NOT NULL | — | Nama role, **UNIQUE** (`uq_roles_name`). Disimpan UPPERCASE. |
| `description` | `VARCHAR(255)` | NULL | — | Deskripsi opsional |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

**Keys:** `PRIMARY KEY (id)`, `UNIQUE KEY uq_roles_name (name)`.

### 2.2 `users`

| Kolom | Tipe | NULL | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT UNSIGNED` | NOT NULL | `AUTO_INCREMENT` | **PK** |
| `username` | `VARCHAR(100)` | NOT NULL | — | **UNIQUE** (`uq_users_username`) |
| `password` | `VARCHAR(255)` | NOT NULL | — | Hash bcrypt (cost 10) |
| `full_name` | `VARCHAR(150)` | NOT NULL | — | Nama lengkap |
| `role_id` | `INT UNSIGNED` | NOT NULL | — | **FK** → `roles(id)`, **INDEX** (`idx_users_role_id`). Ditambahkan setelah `full_name`. |
| `is_active` | `TINYINT(1)` | NOT NULL | `1` | Flag aktif. Ditambahkan setelah `role_id` (lihat §2.6). |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

**Keys:**
- `PRIMARY KEY (id)`
- `UNIQUE KEY uq_users_username (username)`
- `KEY idx_users_role_id (role_id)`
- `CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id)` — **tanpa** `ON DELETE` (default `RESTRICT`): role yang masih dipakai user **tidak bisa dihapus** (memunculkan `ER_ROW_IS_REFERENCED_2` → 409).

> Catatan penting: `role_id` FK **tidak** memakai `ON DELETE CASCADE`. Hapus role gagal
> bila ada user yang memakainya. `user_permission_overrides` **memakai** cascade ke `users`.

### 2.3 `permissions`

| Kolom | Tipe | NULL | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT UNSIGNED` | NOT NULL | `AUTO_INCREMENT` | **PK** |
| `code` | `VARCHAR(100)` | NOT NULL | — | **UNIQUE** (`uq_permissions_code`). Contoh `production:entry:create`. |
| `description` | `VARCHAR(255)` | NULL | — | Deskripsi opsional |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

**Keys:** `PRIMARY KEY (id)`, `UNIQUE KEY uq_permissions_code (code)`.

### 2.4 `role_permissions` (junction role ↔ permission)

| Kolom | Tipe | NULL | Default | Keterangan |
|---|---|---|---|---|
| `role_id` | `INT UNSIGNED` | NOT NULL | — | Bagian dari **composite PK** |
| `permission_id` | `INT UNSIGNED` | NOT NULL | — | Bagian dari **composite PK** |

**Keys:**
- `PRIMARY KEY (role_id, permission_id)` — mencegah duplikat
- `CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE`
- `CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE`

> Tidak ada kolom timestamp. Menghapus role atau permission otomatis menghapus baris di sini.

### 2.5 `user_permission_overrides` (override per-user)

| Kolom | Tipe | NULL | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT UNSIGNED` | NOT NULL | `AUTO_INCREMENT` | **PK** |
| `user_id` | `INT UNSIGNED` | NOT NULL | — | FK → `users(id)` |
| `permission_id` | `INT UNSIGNED` | NOT NULL | — | FK → `permissions(id)` |
| `effect` | `ENUM('ALLOW','DENY')` | NOT NULL | — | Menambah / menghapus permission untuk user ini |
| `created_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NOT NULL | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

**Keys:**
- `PRIMARY KEY (id)`
- `UNIQUE KEY uq_user_permission_overrides_user_permission (user_id, permission_id)` — satu override per (user, permission)
- `CONSTRAINT fk_user_permission_overrides_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE`
- `CONSTRAINT fk_user_permission_overrides_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE`

### 2.6 Migrasi kolom legacy (`users.role` → `role_id`, `is_active`)

Fungsi `migrateUsersToRoleId()` dan `ensureUserIsActiveColumn()` menjamin DB lama
(karya desain awal) ikut ter-upgrade, aman dijalankan ulang tiap boot:

1. Bila kolom `users.role` (ENUM legacy) masih ada → tandai `hadRoleColumn = true`.
2. Bila `users.role_id` belum ada → `ALTER TABLE users ADD COLUMN role_id INT UNSIGNED NULL AFTER full_name` (nullable dulu agar backfill bisa jalan).
3. Backfill: `UPDATE users u LEFT JOIN roles r ON r.name = u.role SET u.role_id = r.id` (nilai enum yang cocok nama role → id; yang tidak cocok → NULL).
4. Nilai yang masih NULL (mis. legacy `USER`/tak dikenal) → fallback ke role `OPERATOR`.
5. `ALTER TABLE users DROP COLUMN role` (hapus enum legacy setelah backfill).
6. Safety net: baris tanpa role (ditambah di luar jalur aplikasi) → `OPERATOR`.
7. `ALTER TABLE users MODIFY COLUMN role_id INT UNSIGNED NOT NULL` (kunci jadi NOT NULL).
8. Tambah index `idx_users_role_id` bila belum ada; tambah constraint `fk_users_role` bila belum ada.
9. `ensureUserIsActiveColumn()`: bila `users.is_active` belum ada → `ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER role_id` (baris lama otomatis aktif = 1).

---

## 3. Seed Idempotent (`src/db/migrate.ts` + model)

Semua seed memakai `INSERT IGNORE` sehingga **edit runtime admin tidak tertimpa** saat boot
(id stabil, assignment hasil edit tetap ada). Urutan seed dalam `runMigrations()`:

1. `CREATE TABLE roles` → `seedRoles()`
2. `CREATE TABLE users` → `migrateUsersToRoleId()` → `ensureUserIsActiveColumn()`
3. `CREATE TABLE permissions` → `seedPermissions()`
4. `CREATE TABLE role_permissions` → `seedRolePermissions()`
5. `CREATE TABLE user_permission_overrides`
6. `pruneOrphanPermissions()` → `pruneOrphanRoles()`

### 3.1 `DEFAULT_ROLES` (dari `src/models/role.model.ts`)

```ts
export const DEFAULT_ROLES: { name: string; description: string }[] = [
  { name: 'ADMIN',    description: 'Full system access and user management' },
  { name: 'OPERATOR', description: 'Daily operational access' },
];

export const ADMIN_ROLE_NAME = 'ADMIN'; // role terproteksi: tidak bisa rename/hapus
```

`seedRoles()` men-`INSERT IGNORE INTO roles (name, description)` untuk tiap role. Hanya **2** role bawaan.

### 3.2 `DEFAULT_PERMISSIONS` (dari `src/models/permission.model.ts`)

```ts
export const DEFAULT_PERMISSIONS: { code: string; description: string }[] = [
  { code: "production:entry:access", description: "Access the production entry site" },
  { code: "production:entry:create", description: "Create production entries" },
  { code: "production:entry:delete", description: "Delete production entries" },
  { code: "production:entry:update", description: "Update production entries" },
  { code: "dashboard:access",        description: "Access the dashboard" },
  { code: "lhp:read",                description: "Read LHP production reports (Laporan Hasil Produksi) and efficiency recaps" },
  { code: "lhp:master:read",         description: "Read LHP master data (kode LHP & job desc alias)" },
  { code: "lhp:master:manage",       description: "Manage LHP master data (kode LHP & job desc alias)" },
  { code: "users:manage",            description: "Manage users and user permission overrides" },
  { code: "roles:manage",            description: "Manage roles and role permissions" },
  { code: "users:read",              description: "Read the user directory for cross-service lookups" },
];
```

`seedPermissions()` men-`INSERT IGNORE INTO permissions (code, description)`. Total **11** permission code bawaan.

### 3.3 `DEFAULT_ROLE_PERMISSIONS` (dari `src/models/permission.model.ts`)

```ts
export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMIN: DEFAULT_PERMISSIONS.map((permission) => permission.code), // SEMUA 11 code
  OPERATOR: ["production:entry:access", "production:entry:create"], // 2 code
};
```

`seedRolePermissions()`:
- Membaca seluruh `roles` (map `name → id`) dan `permissions` (map `code → id`).
- Untuk tiap `[roleName, codes]`: lewati jika role tidak ada; lewati code yang tidak dikenal; lalu `INSERT IGNORE INTO role_permissions (role_id, permission_id)`.
- Idempoten pada composite PK → assignment yang sudah ada tidak digandakan.

### 3.4 Pruning permission orphan — `ORPHANED_PERMISSION_CODES`

Daftar eksplisit (allow-list) code yang **sudah tidak dipakai** layanan/frontend mana pun dan
harus dihapus dari DB lama (karena seed hanya `INSERT IGNORE`, tak pernah menghapus):

```ts
export const ORPHANED_PERMISSION_CODES: string[] = [
  "cs:access",
  "cs:import:upload",
  "cs:import:verify",
  "cs:import:send",
  "cs:dispatch",
  "cs:foreman:assign",
  "cs:qc:approve",
  "cs:task:read",
  "cs:office-tools",
  "production:task:assignee",
  "production:task:work",
  "permissions:manage",
];
```

`pruneOrphanPermissions()`: `DELETE FROM permissions WHERE code IN (...)` (parameter ter-*bind*).
Karena `role_permissions` dan `user_permission_overrides` punya `ON DELETE CASCADE` ke
`permissions`, baris turunannya ikut terhapus. Karena allow-list eksplisit, code yang masih
hidup tak mungkin terhapus tak sengaja. No-op bila array kosong.

### 3.5 Pruning role orphan — `pruneOrphanRoles()`

- `keep = DEFAULT_ROLES.map(r => r.name)` → hanya `ADMIN`, `OPERATOR` yang dipertahankan.
- Cari role yang `name NOT IN (keep)` beserta `user_count` (jumlah user dengan `role_id` tsb).
- **Role yang masih punya user TIDAK dihapus** — hanya di-`console.warn` (agar `users.role_id`
  tidak menjadi orphan / melanggar FK). Operator harus memindahkan user dulu.
- Role orphan tanpa user → `DELETE FROM roles WHERE id = :id` (cascade ke `role_permissions`).

### 3.6 Seed admin default (`src/db/seed.ts`)

Idempoten: hanya membuat user ADMIN default bila `username` belum ada.

- `SEED_ADMIN_USERNAME` (default `admin`), `SEED_ADMIN_PASSWORD` (default `admin12345`),
  `SEED_ADMIN_FULL_NAME` (default `Administrator`) — dari env, ada default aman.
- Password di-hash bcrypt cost 10; user dibuat dengan `role_id` = id role `ADMIN`.
- Ada `console.warn` bahwa default admin dibuat dengan password default.

### 3.7 Import user dari CSV (`src/db/import-users.ts`)

Skrip manual `npm run import-users [file.csv]` — kolom: `username, full_name, password, role`
(deteksi header opsional bila sel pertama `username`). Idempoten: user yang `username`-nya
sudah ada **di-skip** (tidak di-update). Nama role dicocokkan case-insensitive
(di-UPPERCASE). Baris malformed dilaporkan; role tak ditemukan → skip + hitung gagal.

---

## 4. Daftar Endpoint

**19 endpoint total** (termasuk `/health`). Format sukses: `{ status, data, message? }`;
error: `{ status, message }` (+ `errors` pada 400 Zod). Semua route di bawah prefix eksternal
`/api/auth`.

Kolom **Auth**:
- **Public** = tanpa token.
- **Bearer** = hanya butuh token valid (`authenticate`).
- **`<code>`** = `authenticate` + `requirePermission('<code>')`.

`requirePermission` meloloskan bila: `role_name === 'ADMIN'` **atau** ada permission literal
`*` **atau** punya salah satu code yang diminta. Selain itu → 403 `{ status: 403, message: "Permission required" }`.

### 4.1 Health

| # | Method | Internal | Eksternal | Auth |
|---|---|---|---|---|
| 1 | `GET` | `/health` | `/api/auth/health` | Public |

**Response 200:**
```json
{ "status": 200, "message": "OK" }
```

### 4.2 Auth (Public)

#### 2. `POST /user/login` → `/api/auth/user/login`

Public. Body (`loginSchema`): `username` (string, trim, min 1, **wajib**), `password` (string, min 1, **wajib**).

Cek kredensial dengan **401 generik** untuk semua kasus (user tak ada, password salah, akun
`is_active = 0`) — tidak membocorkan keberadaan akun. Hanya rate limiter global yang berlaku.

**Request:**
```json
{ "username": "admin", "password": "admin12345" }
```
**Response 200** (`TokenPair`):
```json
{
  "status": 200,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```
**Error:** `400` validasi Zod; `401` `{ "status": 401, "message": "Invalid username or password" }`; `429` rate limit.

#### 3. `POST /user/now/refresh` → `/api/auth/user/now/refresh`

Public. Body (`refreshTokenSchema`): `refreshToken` (string, min 1, **wajib**).

Verifikasi refresh token; bila user hilang / `is_active = 0` → **401 generik**. Menerbitkan
access token baru (tanpa memutar refresh token — stateless, tanpa rotasi/revokasi).

**Request:**
```json
{ "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
```
**Response 200:**
```json
{
  "status": 200,
  "data": { "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
}
```
**Error:** `400` validasi; `401` `{ "status": 401, "message": "Invalid or expired refresh token" }`; `429`.

### 4.3 Current User (Bearer)

#### 4. `GET /user/now` → `/api/auth/user/now`

Bearer. Mengembalikan profil user yang sedang login (`req.user.id`), termasuk `permissions` efektif.

**Response 200** (`PublicUser` + `permissions`):
```json
{
  "status": 200,
  "data": {
    "id": 1,
    "username": "admin",
    "full_name": "Administrator",
    "role_id": 1,
    "role_name": "ADMIN",
    "permissions": ["production:entry:access", "production:entry:create", "dashboard:access", "lhp:read", "users:manage", "roles:manage", "users:read", "..."],
    "created_at": "2026-09-03T01:56:47.000Z",
    "updated_at": "2026-09-03T01:56:47.000Z"
  }
}
```
**Error:** `401`; `404` `User not found` (bila user terhapus setelah token diterbitkan).

#### 5. `PATCH /user/now` → `/api/auth/user/now`

Bearer. Body (`updateProfileSchema`, minimal satu field): `full_name?` (min 1, max 150),
`password?` (min 8, max 100). Tidak bisa mengubah `role_id`/`username` lewat sini.

**Request:**
```json
{ "full_name": "Johnathan Doe", "password": "newsecret123" }
```
**Response 200:**
```json
{
  "status": 200,
  "message": "Profile updated successfully",
  "data": { "id": 1, "username": "admin", "full_name": "Johnathan Doe", "role_id": 1, "role_name": "ADMIN", "permissions": ["..."], "created_at": "...", "updated_at": "..." }
}
```
**Error:** `400` validasi (termasuk bila tak ada field); `401`; `404`.

#### 6. `DELETE /user/now` → `/api/auth/user/now`

Bearer. Menghapus akun sendiri. Override milik user ikut terhapus (cascade).

**Response 200:**
```json
{ "status": 200, "message": "Account deleted successfully" }
```
**Error:** `401`; `404`.

### 4.4 Admin — User Management (`users:manage`)

#### 7. `POST /user` → `/api/auth/user`

`users:manage`. Body (`createUserSchema`, semua **wajib**):
- `username`: string, trim, min 3, max 50, regex `^[a-zA-Z0-9_]+$`
- `password`: string, min 8, max 100
- `full_name`: string, trim, min 1, max 150
- `role_id`: `z.coerce.number().int().positive()` — harus role yang ada

Validasi service: username duplikat → 409; role tidak ada → 400 `Role does not exist`. Password di-hash bcrypt.

**Request:**
```json
{ "username": "john_doe", "password": "securepass123", "full_name": "John Doe", "role_id": 3 }
```
**Response 201:**
```json
{
  "status": 201,
  "message": "User created successfully",
  "data": { "id": 7, "username": "john_doe", "full_name": "John Doe", "role_id": 3, "role_name": "FOREMAN", "permissions": ["..."], "created_at": "...", "updated_at": "..." }
}
```
**Error:** `400` (validasi / role tidak ada), `401`, `403`, `409` (`Username already taken`).

#### 8. `GET /user` → `/api/auth/user`

`users:manage`. Dua mode:

- **Bila `?user_id=<n>`** → kembalikan satu user (`{ status, data }`, tanpa pagination).
- **Selain itu** → halaman daftar user + `pagination`.

Query (`listUsersQuerySchema`): `user_id?` (string, divalidasi numerik positif di controller via
`extractUserIdFromRequest`, error 400 `A valid positive integer "user_id" is required (query)`),
`search?` (trim, max 100, difilter ke `username`/`full_name`/`role_name`), `page` (default 1),
`pageSize` (default 20, **cap 100**).

**Response 200 (list):**
```json
{
  "status": 200,
  "data": [ { "id": 1, "username": "admin", "full_name": "Administrator", "role_id": 1, "role_name": "ADMIN", "permissions": ["..."], "created_at": "...", "updated_at": "..." } ],
  "pagination": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```
**Response 200 (single):**
```json
{ "status": 200, "data": { "id": 1, "username": "admin", "full_name": "Administrator", "role_id": 1, "role_name": "ADMIN", "permissions": ["..."], "created_at": "...", "updated_at": "..." } }
```
**Error:** `400`; `401`; `403`; `404`.

#### 9. `PATCH /user` → `/api/auth/user?id=<id>`

`users:manage`. Target id dari query `id` (fallback body `id`) via `extractIdFromRequest`.
Body (`updateUserSchema`, minimal satu field): `username?`, `full_name?`, `password?`,
`role_id?`. Username duplikat (user lain) → 409; role tidak ada → 400.

**Request:** `PATCH /api/auth/user?id=7`
```json
{ "full_name": "John D.", "role_id": 2 }
```
**Response 200:**
```json
{ "status": 200, "message": "User updated successfully", "data": { "id": 7, "username": "john_doe", "full_name": "John D.", "role_id": 2, "role_name": "OPERATOR", "permissions": ["..."], "created_at": "...", "updated_at": "..." } }
```
**Error:** `400`; `401`; `403`; `404`; `409`.

#### 10. `DELETE /user` → `/api/auth/user?id=<id>`

`users:manage`. Target id via query `id` (fallback body).

**Response 200:**
```json
{ "status": 200, "message": "User 7 deleted successfully" }
```
**Error:** `400` (`A valid positive integer "id" is required (query or body)`); `401`; `403`; `404`.

### 4.5 Directory lintas-layanan (`users:read`)

#### 11. `GET /user/directory` → `/api/auth/user/directory`

`users:read`. Query (`directoryQuerySchema`): `role_name?` (trim, min 1, max 50, regex
`^[A-Za-z0-9_]+$`, **ditransform ke UPPERCASE**), `page` (default 1), `pageSize`
(**default 100**, cap 100). Dipakai `csServices` untuk memetakan id → full_name (picker/mirror).

**Response 200** (`DirectoryUser` — tanpa kredensial/role_id/timestamp):
```json
{
  "status": 200,
  "data": [ { "id": 2, "username": "operator", "full_name": "Operator Satu", "role_name": "OPERATOR", "is_active": true } ],
  "pagination": { "page": 1, "pageSize": 100, "total": 1, "totalPages": 1 }
}
```
**Error:** `400`; `401`; `403`.

### 4.6 User Permission Overrides (`users:manage`)

#### 12. `GET /user/permission-overrides` → `/api/auth/user/permission-overrides?user_id=<n>`

`users:manage`. `user_id` **wajib** (query). User tidak ada → 404.

**Response 200:**
```json
{
  "status": 200,
  "data": {
    "user_id": 7,
    "overrides": [ { "code": "dashboard:access", "effect": "ALLOW" }, { "code": "production:entry:delete", "effect": "DENY" } ]
  }
}
```
**Error:** `400`; `401`; `403`; `404`.

#### 13. `PUT /user/permission-overrides` → `/api/auth/user/permission-overrides?user_id=<n>`

`users:manage`. `user_id` **wajib**. Body (`setUserOverridesSchema`):
`overrides` = array `{ code (string, trim, min 1, max 100), effect ('ALLOW'|'DENY') }`.
**Replace penuh** (bukan patch): daftar baru menggantikan seluruh override lama.
Code dideduplikasi (entri terakhir menang); code tak dikenal → 400
`Unknown permission code: <code>`. User tak ada → 404.

**Request:** `PUT /api/auth/user/permission-overrides?user_id=7`
```json
{ "overrides": [ { "code": "dashboard:access", "effect": "ALLOW" } ] }
```
**Response 200:**
```json
{
  "status": 200,
  "message": "User permission overrides updated successfully",
  "data": { "user_id": 7, "overrides": [ { "code": "dashboard:access", "effect": "ALLOW" } ] }
}
```
**Error:** `400`; `401`; `403`; `404`.

### 4.7 Roles

#### 14. `GET /role` → `/api/auth/role`

**Bearer (any authenticated)**. Query (`listRolesQuerySchema`): `search?` (trim, max 100, filter
`name`/`description`), `page` (default 1), `pageSize` (default 20, cap 100). Tiap role disertai
`permissions[]` (code yang diberikan).

**Response 200:**
```json
{
  "status": 200,
  "data": [
    { "id": 1, "name": "ADMIN", "description": "Full system access and user management", "created_at": "...", "updated_at": "...", "permissions": ["production:entry:access", "dashboard:access", "lhp:read", "users:manage", "roles:manage", "users:read", "..."] },
    { "id": 2, "name": "OPERATOR", "description": "Daily operational access", "created_at": "...", "updated_at": "...", "permissions": ["production:entry:access", "production:entry:create"] }
  ],
  "pagination": { "page": 1, "pageSize": 20, "total": 2, "totalPages": 1 }
}
```
**Error:** `401`.

#### 15. `POST /role` → `/api/auth/role`

`roles:manage`. Body (`createRoleSchema`): `name` (trim, min 1, max 50, regex `^[A-Za-z0-9_]+$`,
**auto-UPPERCASE**), `description?` (trim, max 255, nullable). Nama duplikat → 409.

**Request:**
```json
{ "name": "QC", "description": "Quality control access" }
```
**Response 201:**
```json
{ "status": 201, "message": "Role created successfully", "data": { "id": 3, "name": "QC", "description": "Quality control access", "created_at": "...", "updated_at": "..." } }
```
**Error:** `400`; `401`; `403`; `409`.

#### 16. `PATCH /role` → `/api/auth/role?id=<id>`

`roles:manage`. Target id via query `id` (fallback body). Body (`updateRoleSchema`, minimal satu):
`name?` (auto-UPPERCASE), `description?`. Aturan: role **`ADMIN` tidak bisa di-rename** (400);
nama duplikat → 409.

**Request:** `PATCH /api/auth/role?id=3`
```json
{ "description": "Quality control team" }
```
**Response 200:**
```json
{ "status": 200, "message": "Role updated successfully", "data": { "id": 3, "name": "QC", "description": "Quality control team", "created_at": "...", "updated_at": "..." } }
```
**Error:** `400` (termasuk `The "ADMIN" role cannot be renamed`); `401`; `403`; `404`; `409`.

#### 17. `DELETE /role` → `/api/auth/role?id=<id>`

`roles:manage`. Target id via query `id` (fallback body). **Role `ADMIN` tidak bisa dihapus**
(400 `The "ADMIN" role cannot be deleted`). Menghapus role yang masih dipakai user → gagal
FK (`ER_ROW_IS_REFERENCED_2`) → 409 `Resource is in use or referenced`.

**Response 200:**
```json
{ "status": 200, "message": "Role 3 deleted successfully" }
```
**Error:** `400`; `401`; `403`; `404`; `409`.

### 4.8 Permissions

#### 18. `GET /permission` → `/api/auth/permission`

**Bearer (any authenticated)**. Katalog seluruh permission.

**Response 200:**
```json
{
  "status": 200,
  "data": [
    { "id": 1, "code": "production:entry:access", "description": "Access the production entry site", "created_at": "...", "updated_at": "..." },
    { "id": 2, "code": "production:entry:create", "description": "Create production entries", "created_at": "...", "updated_at": "..." }
  ]
}
```
**Error:** `401`.

#### 19. `PUT /permission/role` → `/api/auth/permission/role?id=<id>`

`roles:manage`. Target role id via query `id` (fallback body). Body
(`setRolePermissionsSchema`): `permissions` = array string code (boleh kosong untuk mengosongkan).
**Replace penuh** set permission role. Role tak ada → 404; code tak dikenal → 400
`Unknown permission code: <code>`. Code dideduplikasi.

**Request:** `PUT /api/auth/permission/role?id=2`
```json
{ "permissions": ["production:entry:access", "production:entry:create"] }
```
**Response 200:**
```json
{ "status": 200, "message": "Role permissions updated successfully", "data": { "role_id": 2, "permissions": ["production:entry:access", "production:entry:create"] } }
```
**Error:** `400`; `401`; `403`; `404`.

### 4.9 Ringkasan tabel endpoint

| # | Method | Internal | Eksternal | Auth | Sukses |
|---|---|---|---|---|---|
| 1 | GET | `/health` | `/api/auth/health` | Public | 200 |
| 2 | POST | `/user/login` | `/api/auth/user/login` | Public | 200 |
| 3 | POST | `/user/now/refresh` | `/api/auth/user/now/refresh` | Public | 200 |
| 4 | GET | `/user/now` | `/api/auth/user/now` | Bearer | 200 |
| 5 | PATCH | `/user/now` | `/api/auth/user/now` | Bearer | 200 |
| 6 | DELETE | `/user/now` | `/api/auth/user/now` | Bearer | 200 |
| 7 | POST | `/user` | `/api/auth/user` | `users:manage` | 201 |
| 8 | GET | `/user` | `/api/auth/user` | `users:manage` | 200 |
| 9 | PATCH | `/user` | `/api/auth/user?id=` | `users:manage` | 200 |
| 10 | DELETE | `/user` | `/api/auth/user?id=` | `users:manage` | 200 |
| 11 | GET | `/user/directory` | `/api/auth/user/directory` | `users:read` | 200 |
| 12 | GET | `/user/permission-overrides` | `/api/auth/user/permission-overrides?user_id=` | `users:manage` | 200 |
| 13 | PUT | `/user/permission-overrides` | `/api/auth/user/permission-overrides?user_id=` | `users:manage` | 200 |
| 14 | GET | `/role` | `/api/auth/role` | Bearer | 200 |
| 15 | POST | `/role` | `/api/auth/role` | `roles:manage` | 201 |
| 16 | PATCH | `/role` | `/api/auth/role?id=` | `roles:manage` | 200 |
| 17 | DELETE | `/role` | `/api/auth/role?id=` | `roles:manage` | 200 |
| 18 | GET | `/permission` | `/api/auth/permission` | Bearer | 200 |
| 19 | PUT | `/permission/role` | `/api/auth/permission/role?id=` | `roles:manage` | 200 |

### 4.10 Konvensi error & envelope

- **Sukses:** `{ "status": <code>, "data": ..., "message"?: string }`.
- **Error:** `{ "status": <code>, "message": string }`; 400 Zod menambah `errors` =
  `result.error.flatten()` (mis. `{ "fieldErrors": { "username": ["..."] }, "formErrors": [] }`).
- **400** `"Validation failed"` dari middleware `validate`.
- **401** pesan bervariasi: `Authorization header missing or malformed`, `Authorization token is empty`,
  `Invalid or expired access token`, `Invalid username or password`, `Invalid or expired refresh token`, `Not authenticated`.
- **403** `"Permission required"` (dari `requirePermission`).
- **404** `notFoundHandler`: `` `Route not found: ${method} ${originalUrl}` ``; atau `User not found` / `Role not found` dari service.
- **409** dari MySQL: `ER_DUP_ENTRY` → `"Resource already exists (duplicate entry)"`;
  `ER_NO_REFERENCED_ROW_2` / `ER_ROW_IS_REFERENCED_2` → `"Resource is in use or referenced"`.
- **429** `"Too many requests, please try again later"` (rate limiter global, key per IP).
- **500** `"Internal server error"` (fallback, di-log).

**Rate limiting:** limiter global di semua route, window `RATE_LIMIT_WINDOW_MS` (default 900000 ms = 15 menit),
max `RATE_LIMIT_MAX` (default 300) per IP. `trust proxy` di-set dari `TRUST_PROXY` (jumlah hop, default 1 — service di belakang 1 nginx hop).

---

## 5. Auth Flow & Token

### 5.1 Login

`loginUser()` (`src/services/user.service.ts`):
1. `findUserByUsername(username)`.
2. Tolak **401 generik** bila: user tak ada **atau** `bcrypt.compare(password, user.password)` gagal **atau** `!user.is_active`. Satu pesan sama untuk semua → tidak ada user enumeration.
3. `resolveRole(user.role_id)` → ambil role (error 400 bila role hilang).
4. `computeEffectivePermissions(user.id, user.role_id)` → hitung permission efektif.
5. Terbitkan `accessToken` = `signAccessToken({ id, username, role_id, role_name, permissions })`,
   `refreshToken` = `signRefreshToken(user.id)`.

### 5.2 Refresh

`refreshAccessToken(refreshToken)`:
1. `verifyRefreshToken` — gagal → **401** `Invalid or expired refresh token`.
2. `userId = Number(payload.sub)`; ambil user. User hilang / `is_active = 0` → **401** generik.
3. Hitung ulang role + permission efektif (jadi perubahan role/permission **baru berlaku setelah refresh**).
4. Terbitkan **hanya** `accessToken` baru (refresh token **tidak** diputar).

> Konsekuensi desain (penting untuk migrasi): guard membaca **klaim token**, bukan DB.
> Perubahan role/permission/override baru efektif setelah **refresh atau re-login**.
> Access token tidak dirotasi saat refresh (aman untuk pemanggil konkuren berbagi satu token baru).

### 5.3 GetMe

`GET /user/now` → `getProfile(req.user.id)` → `getUserById` → `findPublicUserById` (INNER JOIN
roles → `role_name`) → `withPermissions()` menambahkan `permissions[]` efektif. Bila user sudah
terhapus → 404.

### 5.4 Isi & masa berlaku JWT

**Access token** (`AccessTokenPayload`, `signAccessToken`), signed dengan `JWT_ACCESS_SECRET`,
algoritma default `HS256`:

| Klaim | Tipe | Isi |
|---|---|---|
| `sub` | string | `String(user.id)` — id user (`users.id`) |
| `username` | string | Username |
| `role_id` | number | id role (`roles.id`) |
| `role_name` | string | Nama role, mis. `ADMIN` |
| `permissions` | string[] | Permission efektif (role ∪ ALLOW − DENY) |
| `exp`/`iat` | number | Standar JWT; `exp` = `ACCESS_TOKEN_EXPIRES_IN` (default **`15m`**) |

**Refresh token** (`RefreshTokenPayload`), signed dengan `JWT_REFRESH_SECRET`:

| Klaim | Tipe | Isi |
|---|---|---|
| `sub` | string | `String(userId)` |
| `exp`/`iat` | number | `exp` = `REFRESH_TOKEN_EXPIRES_IN` (default **`7d`**) |

Token bersifat **stateless** — tanpa rotasi/revokasi server-side (tidak ada tabel
`refresh_tokens`). Verifikasi: `verifyAccessToken` / `verifyRefreshToken`.

### 5.5 Perhitungan `permissions` efektif

`computeEffectivePermissions(userId, roleId)` (`src/services/permission.service.ts`):

```
effective = (role codes ∪ ALLOW override codes) − DENY override codes
```

- Sumber: `listRolePermissionCodes(roleId)` (dari `role_permissions` JOIN `permissions`,
  urut `p.id ASC`) + `listUserOverrides(userId)` (dari `user_permission_overrides`, effect mentah `ALLOW`/`DENY`).
- `mergePermissions`: kumpulkan semua code yang di-`DENY`; gabung `[...roleCodes, ...allowCodes]`;
  buang yang ada di `deny` atau duplikat. Urutan: **role codes dulu**, lalu ekstra dari ALLOW.
- Varian batch `computeEffectivePermissionsForUsers(users)` memakai **jumlah query konstan**:
  satu query untuk semua (role → code) dari role unik, satu query untuk semua override user.
  Dipakai di listing user (mis. `GET /user`) agar tidak N+1.

### 5.6 Hashing password

`bcrypt` dengan **`SALT_ROUNDS = 10`**, dipakai di: `createUserByAdmin`, `updateProfile`,
`updateUserByAdmin` (`user.service.ts`), `seedAdmin` (`db/seed.ts`), dan `import-users` (`db/import-users.ts`).
Verifikasi saat login via `bcrypt.compare`.

### 5.7 JWT dipakai bersama csServices (kontrak shared-JWT)

- `csServices` memverifikasi access token yang **ditandatangani auth-backend** memakai
  `JWT_ACCESS_SECRET` yang **sama persis** (`csServices/src/middleware/auth.middleware.ts`:
  `jwt.verify(token, env.JWT_ACCESS_SECRET)`).
- **Mismatch secret = 401 senyap di csServices.** Di compose, keduanya membaca
  `JWT_ACCESS_SECRET` yang sama (`compose.yml`).
- csServices hanya membaca klaim `sub`, `username`, `role_name` (fallback `role`), `permissions`.
  **Code permission di-define & di-seed di auth-backend**; csServices hanya memberi label human-readable (`csServices/src/util/permissions.ts`).
- Token lama (pra-rework PBAC, klaim `role` string saja) tetap lolos `authenticate`:
  `role_name` fallback dari klaim `role`, `permissions` default `[]`.
- `role_name === 'ADMIN'` atau permission literal `*` melewati **semua** guard (di kedua layanan).

### 5.8 Middleware `authenticate` & `requirePermission`

`authenticate` (`src/middlewares/auth.middleware.ts`):
- Wajib header `Authorization: Bearer <token>`; absen/salah format → 401.
- Verifikasi `verifyAccessToken` → isi `req.user = { id, username, role_id, role_name, permissions }`.
- Token legacy degradasi mulus (`role_name` dari `role`, `permissions` `[]`). Gagal verifikasi → 401.

`requirePermission(...codes)`:
- Bila `!req.user` → 401 `Not authenticated`.
- Lolos bila `role_name === 'ADMIN'` **atau** `permissions.includes('*')` **atau** salah satu `codes` ada di `permissions`. Selain itu → 403 `Permission required`.

`validate(schema, source='body')`: `safeParse`; gagal → 400 `{ status, message: 'Validation failed', errors }`;
sukses → ganti `req[source]` dengan data ter-parse. **Strict key-stripping hanya untuk `body`**:
field body yang tak terdaftar di schema dihapus. `extractIdFromRequest` (query `id` → fallback body `id`)
dan `extractUserIdFromRequest` (query `user_id`) memvalidasi id numerik positif (400 bila invalid).

---

## 6. Daftar Permission Code & Role Default

### 6.1 Seluruh permission code (11 code bawaan `DEFAULT_PERMISSIONS`)

| # | Code | Deskripsi |
|---|---|---|
| 1 | `production:entry:access` | Access the production entry site |
| 2 | `production:entry:create` | Create production entries |
| 3 | `production:entry:delete` | Delete production entries |
| 4 | `production:entry:update` | Update production entries |
| 5 | `dashboard:access` | Access the dashboard |
| 6 | `lhp:read` | Read LHP production reports (Laporan Hasil Produksi) and efficiency recaps |
| 7 | `lhp:master:read` | Read LHP master data (kode LHP & job desc alias) |
| 8 | `lhp:master:manage` | Manage LHP master data (kode LHP & job desc alias) |
| 9 | `users:manage` | Manage users and user permission overrides |
| 10 | `roles:manage` | Manage roles and role permissions |
| 11 | `users:read` | Read the user directory for cross-service lookups |

> Permission di atas boleh ditambah saat runtime (mis. lewat `POST`/`PUT` yang menyebut code),
> tetapi katalog default hanya 11 ini. Guard `requirePermission` juga mengenali literal `*`.

### 6.2 Role default & permission yang dimiliki

| Role | Deskripsi | Permission (dari `DEFAULT_ROLE_PERMISSIONS`) |
|---|---|---|
| **ADMIN** | Full system access and user management | **Semua 11** code: `production:entry:access`, `production:entry:create`, `production:entry:delete`, `production:entry:update`, `dashboard:access`, `lhp:read`, `lhp:master:read`, `lhp:master:manage`, `users:manage`, `roles:manage`, `users:read` |
| **OPERATOR** | Daily operational access | `production:entry:access`, `production:entry:create` |

Catatan penting:
- **ADMIN** juga melewati semua guard berdasarkan `role_name === 'ADMIN'` (bahkan tanpa code) —
  jadi kombinasi `role_name = ADMIN` **atau** punya code yang diminta. ADMIN tidak bisa di-rename/dihapus.
- Role selain bawaan (mis. `QC`, `FOREMAN`) dapat dibuat via `POST /role` dan diberi code via
  `PUT /permission/role`. `pruneOrphanRoles()` akan menghapus role di luar `DEFAULT_ROLES`
  **hanya bila tidak punya user**.
- Override per-user (`ALLOW`/`DENY`) menyesuaikan permission di atas per individu.

### 6.3 Permission code yang di-prune (`ORPHANED_PERMISSION_CODES`, 12 code)

`cs:access`, `cs:import:upload`, `cs:import:verify`, `cs:import:send`, `cs:dispatch`,
`cs:foreman:assign`, `cs:qc:approve`, `cs:task:read`, `cs:office-tools`,
`production:task:assignee`, `production:task:work`, `permissions:manage`.
Code ini **dihapus** dari `permissions` saat boot (beserta relasinya via cascade) dan
**tidak boleh** muncul di seed baru.

---

## 7. Konfigurasi Lingkungan (`src/config/env.ts`)

Semua env divalidasi Zod; gagal → proses exit(1) dengan `fieldErrors`.

| Variabel | Default | Keterangan |
|---|---|---|
| `NODE_ENV` | `development` | `development`\|`production`\|`test` |
| `PORT` | `3000` | Port listen (compose: `3001`) |
| `DB_HOST` | `127.0.0.1` | Host MySQL (compose: `mysql`) |
| `DB_PORT` | `3306` | Port MySQL |
| `DB_USER` | `root` | User MySQL (compose: `auth_user`) |
| `DB_PASSWORD` | `''` | Password MySQL (compose: `auth_pass`) |
| `DB_NAME` | `auth_backend` | **Nama DB** (produksi: `auth_db`) |
| `JWT_ACCESS_SECRET` | — (**wajib**, min 1) | Secret access token; **harus sama** dengan csServices |
| `JWT_REFRESH_SECRET` | — (**wajib**, min 1) | Secret refresh token |
| `ACCESS_TOKEN_EXPIRES_IN` | `15m` | Masa berlaku access token |
| `REFRESH_TOKEN_EXPIRES_IN` | `7d` | Masa berlaku refresh token |
| `TRUST_PROXY` | `1` | Jumlah hop proxy yang dipercaya (`0` = tanpa proxy) |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Jendela rate limit (15 menit) |
| `RATE_LIMIT_MAX` | `300` | Max request per IP per jendela |

Seed admin (dipakai `db/seed.ts`, bukan di schema env): `SEED_ADMIN_USERNAME` (`admin`),
`SEED_ADMIN_PASSWORD` (`admin12345`), `SEED_ADMIN_FULL_NAME` (`Administrator`).

---

## 8. Catatan untuk Penulisan Ulang di Next.js

1. **DB tetap MySQL `auth_db`** dengan 5 tabel + DDL/seed idempoten di atas. Bila tetap satu
   MySQL untuk `auth_db` + `cs_db`, pertahankan skema & constraint persis agar token/JWT dan
   join lintas-layanan tetap kompatibel.
2. **JWT contract wajib dipertahankan**: `JWT_ACCESS_SECRET` sama dengan csServices; klaim
   `sub`, `username`, `role_id`, `role_name`, `permissions` (access) dan `sub` (refresh);
   HS256; masa berlaku `15m`/`7d`. Token lama (klaim `role`) tetap harus di-*accept*.
3. **Permission dihitung di login/refresh dan disnapshot ke token** — guard baca token, bukan DB.
   Pertahankan perilaku ini (atau sengaja ubah dengan strategi refresh yang eksplisit).
4. **Envelope respons** (`{ status, data, message? }` / `{ status, message, errors? }`) dan
   **path eksternal `/api/auth/*`** harus dijaga agar klien (dashboard, entry-web,
   csServices) tidak berubah. Di Next.js ini jadi Route Handlers di bawah `/api/auth/...`.
5. **Path ID via query** (`?id=`, `?user_id=`) dan **strict key-stripping body** adalah perilaku
   yang diamati klien; pertahankan bila ingin drop-in compatible.
6. **`ADMIN` sebagai nama role istimewa** (bypass guard, tak bisa rename/hapus) dan
   **`*` sebagai bypass** — pertahankan semantiknya.

---

## Ringkasan

- **Jumlah tabel:** **5** — `roles`, `users`, `permissions`, `role_permissions`, `user_permission_overrides`.
- **Jumlah endpoint:** **19** — 1 health, 2 auth publik, 3 current-user, 4 admin user, 1 directory, 2 permission-overrides, 4 roles, 2 permissions.
- **Jumlah permission code:** **11** bawaan (`DEFAULT_PERMISSIONS`); **12** code orphan yang di-prune (`ORPHANED_PERMISSION_CODES`).
- **Role default:** **2** — `ADMIN` (semua 11 code), `OPERATOR` (`production:entry:access`, `production:entry:create`).
- **Path file yang ditulis:** `/c/Users/Celi/Documents/ngodonf/JFI-lhp/JFI-Backend/migrasi-nextjs/backend/auth-backend.md`
