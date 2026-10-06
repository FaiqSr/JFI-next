# Arsitektur Sistem Saat Ini (Sebelum Migrasi)

Dokumen ini menggambarkan arsitektur monorepo JFI **apa adanya** sebelum konsolidasi
ke Next.js. Menjadi acuan tunggal untuk memetakan komponen lama → komponen baru.

## 1. Gambaran Tingkat Tinggi

```
                         ┌──────────────────────────────────────────┐
                         │              Browser / Mobile             │
                         └───────────────┬──────────────────────────┘
                                         │ HTTP (satu origin via nginx / tunnel)
                                         ▼
                    ┌────────────────────────────────────────────┐
                    │   nginx  (compose: ports 80/443)            │
                    │   + cloudflared tunnel (jfi.faiqsr.my.id)   │
                    └───┬──────────┬───────────┬───────────┬───────┘
                        │          │           │           │
              /api/cs/ │          │ /api/auth/│ /dashboard/│ /
                        ▼          ▼           ▼           ▼
                 ┌──────────┐ ┌───────────┐ ┌────────┐ ┌──────────────┐
                 │csServices│ │auth-backend│ │dashboard│ │entry-website │
                 │ :3002    │ │ :3001      │ │ static │ │ static       │
                 │ Express  │ │ Express    │ │ :5173  │ │ :5173        │
                 └────┬─────┘ └─────┬──────┘ └────────┘ └──────────────┘
                      │             │
                      └──────┬──────┘
                             ▼
                   ┌────────────────────┐
                   │  MySQL 8 (1 kontainer) │
                   │  ├── cs_db          │
                   │  └── auth_db        │
                   └────────────────────┘
```

Semua trafik masuk lewat **satu origin** (nginx). Frontend memanggil API dengan
path relatif (`/api/cs/...`, `/api/auth/...`) sehingga tidak ada masalah CORS di
produksi (di dev, backend mengaktifkan `cors()`).

## 2. Komponen Backend

### 2.1 auth-backend (Express 5 + TS + MySQL)

- **Tanggung jawab**: user, role, permission, JWT (access + refresh).
- **Mount router** (`src/app.ts`): `/user`, `/role`, `/permission` + `/health`.
- **DB**: `auth_db`. Tabel: `roles`, `users`, `permissions`, `role_permissions`,
  `user_permission_overrides` (detail di [`backend/auth-backend.md`](auth-backend.md)).
- **Port**: dev `3000`; di compose `3001`.
- **Migrasi**: idempotent, auto-run saat boot (`src/db/migrate.ts`) + seed roles,
  permissions, role_permissions.
- **JWT** (`src/services/token.service.ts`):
  - Access token payload: `{ username, role_id, role_name, permissions[], sub }`.
  - Refresh token payload: `{ sub }`.
  - Ditandatangani `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`.
  - Masa berlaku default: access `15m`, refresh `7d`.
- **Permission codes** (sumber kebenaran: `src/models/permission.model.ts`):
  `production:entry:access`, `production:entry:create`, `production:entry:delete`,
  `production:entry:update`, `dashboard:access`, `lhp:read`, `lhp:master:read`,
  `lhp:master:manage`, `users:manage`, `roles:manage`, `users:read`.
- **Role default**: `ADMIN` (semua permission) dan `OPERATOR`
  (`production:entry:access`, `production:entry:create`).

### 2.2 csServices (Express 5 + TS + MySQL)

- **Tanggung jawab**: API production entry (flat data) + LHP (Laporan Hasil
  Produksi) + efisiensi + logs + dashboard stats.
- **Mount router** (`src/app.ts`): `/produksi/*` + `/health`.
  nginx mengekspos sebagai `/api/cs/produksi/*`.
- **DB**: `cs_db`. Tabel: `tbl_ring_satu`, `tbl_ring_dua`, `tbl_ring_tiga`,
  `tbl_djg`, `tbl_se`, `tbl_gnm`, `tbl_api_logs`, `tbl_error_logs`,
  `tbl_audit_logs`, `cs_kode_lhp`, `cs_mesin_alias`
  (detail di [`backend/csServices.md`](csServices.md)).
- **Port**: dev `3002`.
- **Migrasi**: idempotent, auto-run saat boot (`src/db/migrate.ts`), termasuk seed
  `cs_kode_lhp` (~2992 baris) dan `cs_mesin_alias`.
- **Auth**: memverifikasi JWT yang **sama** dengan auth-backend
  (`JWT_ACCESS_SECRET` harus identik). Middleware `authenticate` mengisi
  `req.user { id, username, role_name, permissions }`; `requirePermission(...)`
  menjaga setiap route. ADMIN / permission `*` bypass. **Tidak ada** `requireAdmin`.
- **AUTH_API_URL**: csServices memanggil auth-backend (via nginx) untuk resolusi
  nama operator (self-profile + user directory).
- **Rate limiting**: global limiter + `heavyRateLimiter` untuk endpoint berat
  (all-data, LHP export, efficiency, logs). Konfigurasi lewat env
  `RATE_LIMIT_*`, `TRUST_PROXY_HOPS`.
- **Logging**: middleware `produksiRequestLogger` menulis `tbl_api_logs`;
  error handler menulis `tbl_error_logs`; perubahan data dicatat di
  `tbl_audit_logs`.

### 2.3 Konvensi backend

- Berlapis per fitur: `route → controller → service → repo`, DTO zod di
  `lib/validation/` (csServices) / `schemas/` (auth-backend).
- Raw SQL dengan named placeholder (`:name`), **tanpa ORM** penuh.
- DDL idempotent: `CREATE TABLE IF NOT EXISTS` + tiap `ALTER`/`DROP` dijaga
  `information_schema`.
- **Envelope response — DUA bentuk berbeda** (penting saat migrasi):
  - **auth-backend**: `{ status, message, data, pagination? }` (ada `status` numerik).
  - **csServices**: **flat**, mengikuti kontrak backend lama —
    `{ data, pagination }` untuk list, `{ data }` untuk objek, `{ message }` untuk
    sukses/hapus, `{ message, errors }` untuk validasi 400. **Tidak** ada wrapper
    `{ status }`. (OpenAPI csServices mengklaim bentuk `{status,data}` tetapi kode
    sebenarnya flat — jangan ikuti OpenAPI untuk csServices.)
  - Pagination (keduanya): `{ page, pageSize, total, totalPages }` (offset-based).

## 3. Komponen Frontend Web

### 3.1 dashboard (React 19 + Vite SPA)

- **Pengguna**: admin/management + foreman (per-area).
- **Routing**: **state** `activeTab` (TabId) di `src/App.tsx`, bukan react-router.
- **Layout**: `Sidebar` (menu per tab, digate permission) + `Header` + `<main>`
  + modal (`DetailModal`, `EditRecordModal`, `Dialog`).
- **Data**: fetch custom di `src/api/*`, token di localStorage, refresh otomatis
  30s untuk stats, refresh-token on 401.
- **Tab** (dari `src/tabs.ts`): `overview`, `ring1`, `ring2`, `ring3`, `djg`,
  `se`, `gnm`, `lhp`, `lhp-normal`, `lhp-eff-mesin`, `lhp-eff-operator`,
  `lhp-rekap-mesin`, `lhp-rekap-operator`, `master-kode-lhp`, `master-mesin-alias`,
  `users`, `roles`. Detail di [`frontend/dashboard.md`](dashboard.md).
- **Home context**: `roleHome` menentukan tampilan `ForemanHome` (scope area) vs
  `ManagementHome`.
- **Env**: `VITE_API_BASE_URL` (build-time).

### 3.2 production-entry-website (React + Vite SPA, react-router-dom)

- **Pengguna**: operator produksi per area.
- **Routing**: react-router `Routes` — `/`, `/profile`, `/ring-1`, `/ring-2`,
  `/ring-3`, `/se`, `/djg`, `/gnm`.
- **Layout**: wrapper `<main>` sempit (mobile-first), `Landing` (katalog
  worksheet), form per area (`RingFormPage` varian 1/2/3, `SeFormPage`,
  `DjgFormPage`, `GnmFormPage`).
- **Alur**: login → landing → pilih worksheet → isi form (draft autosave
  `useDraft`, `TimeTracker`) → submit POST ke csServices.
- **Permission gate**: `production:entry:access`.
- Detail di [`production-entry-website.md`](production-entry-website.md).
- **Env**: `VITE_API_BASE_URL` (build-time).

> **Catatan:** ada repo ke-5 `JFI-mobile-app` (Expo/React Native) di superproject, tetapi
> **tidak ikut dimigrasikan** — ini aplikasi native terpisah, bukan bagian dari website
> Next.js. Fungsinya (entry produksi operator) sudah tercakup oleh area `/entry` di web.

## 4. Deployment

- **Compose** (`compose.yml`): `nginx` (:80/:443) → `cs` (:3002),
  `auth-backend` (:3001), `dashboard` & `entry-web` (static nginx :5173),
  di atas **satu** container `mysql` (menampung `auth_db` + `cs_db`) plus
  `cloudflared`.
- **nginx** (`nginx.conf`) path map:
  - `/api/cs/` → csServices (strip prefix → internal `/produksi/*`, `/lhp/*`, `/logs/*`).
  - `/api/auth/` → auth-backend.
  - `/dashboard/` → dashboard SPA (fallback `/index.html`).
  - `/` → entry website.
- **Frontend** disajikan statis; SPA fallback `try_files ... /index.html`.
- **Kredensial**: `JWT_ACCESS_SECRET` harus sama di `auth-backend/.env` dan
  `csServices/.env`. MySQL: `auth_user`/`auth_pass` punya full privileges agar
  kedua service bisa `CREATE DATABASE IF NOT EXISTS`.

## 5. Titik Integrasi Antar-Repo (yang harus dijaga saat konsolidasi)

| Integrasi | Detail | Risiko saat migrasi |
|---|---|---|
| **Shared JWT** | auth-backend menandatangani, csServices memverifikasi dengan secret sama | Wajib pertahankan klaim (`role_name`, `permissions[]`, `sub`) persis. |
| **Permission codes** | Di-seed di auth-backend, dilabeli di csServices (`src/util/permissions.ts`) | Pertahankan kode & semantik `*`/ADMIN bypass. |
| **Operator name snapshot** | csServices memanggil auth-backend via `AUTH_API_URL` | Di Next.js bisa jadi panggilan internal (fungsi, bukan HTTP). |
| **Envelope response** | auth-backend: `{ status, message, data }`; csServices: **flat** (`{ data, pagination }`, `{ message }`) | Frontend lama bergantung pada bentuk masing-masing; jangan diseragamkan tanpa ubah pemanggil. |
| **Path API** | `/api/cs/produksi/*`, `/api/auth/*` | Frontend memanggil path relatif; pertahankan atau sesuaikan bersamaan. |
| **DB terpisah** | `auth_db` + `cs_db` di satu MySQL | Bisa tetap 2 DB, atau digabung (butuh keputusan). |

Lihat [`RENCANA-MIGRASI.md`](RENCANA-MIGRASI.md) untuk strategi eksekusi.
