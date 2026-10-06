# Rencana Migrasi ke Satu Aplikasi Next.js

Tujuan: **menggabungkan 4 repo** (2 backend Express, 2 web React SPA)
menjadi **satu aplikasi Next.js** (App Router) dengan **satu MySQL** (2 database),
**satu** sistem auth JWT, dan **dua area UI** (dashboard admin + entry operator).

> Dokumen ini strategi & pemetaan. Detail per-repo ada di file masing-masing
> (`backend-*.md`, `frontend-*.md`, `dashboard.md`, `production-entry-website.md`).

## 1. Keputusan Desain Awal

| Topik | Keputusan usulan | Alasan |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | Satu runtime untuk UI + API. |
| API | Route Handlers di `app/api/**` | Menggantikan Express csServices + auth-backend. |
| DB access | `mysql2/promise` (raw SQL, named placeholder) | Mempertahankan query lama 1:1, tanpa ORM baru. |
| Database | **Tetap 2 skema**: `auth_db` + `cs_db` di satu MySQL | Minim risiko; bisa digabung belakangan. |
| Auth | JWT access + refresh, cookie httpOnly **atau** header Bearer | Pertahankan klaim token yang sama. |
| Styling | Tailwind CSS | Sudah dipakai kedua SPA. |
| Chart | `chart.js` + `react-chartjs-2` | Sudah dipakai dashboard. |
| State | React state/`fetch` (migrasi bertahap) | Kedua SPA pakai fetch manual, bukan lib state besar. |

### Pertanyaan yang perlu diputuskan user
1. **URL publik**: apakah `/api/cs/produksi/*` & `/api/auth/*` dipertahankan
   persis (agar kompatibel) atau dirapikan (mis. `/api/produksi/*`, `/api/auth/*`)?
2. **Auth di browser**: pindah ke cookie httpOnly (lebih aman, SSR-friendly)
   atau tetap Bearer token di localStorage seperti sekarang?
3. **DB**: tetap 2 database atau digabung jadi satu skema?

> **Di luar cakupan:** repo `JFI-mobile-app` (Expo/React Native) **tidak** dimigrasikan —
> ini aplikasi native terpisah, bukan bagian dari website Next.js.

## 2. Struktur Target (usulan)

```
jfi-next/
├── app/
│   ├── (entry)/                  # area operator — dari production-entry-website
│   │   ├── page.tsx              # Landing (katalog worksheet)
│   │   ├── login/page.tsx
│   │   ├── profile/page.tsx
│   │   ├── ring-1/page.tsx  ring-2/…  ring-3/…  se/…  djg/…  gnm/…
│   ├── (dashboard)/              # area admin — dari dashboard
│   │   ├── dashboard/page.tsx    # Overview
│   │   ├── ring1…ring3, djg, se, gnm/page.tsx
│   │   ├── lhp/…                 # lhp-normal, efisiensi, rekap
│   │   ├── master/kode-lhp/page.tsx
│   │   ├── master/mesin-alias/page.tsx
│   │   ├── users/page.tsx   roles/page.tsx
│   ├── api/
│   │   ├── auth/…                # dari auth-backend (login, now, refresh, user, role, permission)
│   │   └── cs/produksi/…         # dari csServices (entry, dashboard, lhp, logs, master)
│   └── layout.tsx
├── lib/
│   ├── db.ts                     # koneksi mysql2 (auth_db + cs_db)
│   ├── auth/ (jwt, password, permission guard)
│   ├── validation/ (zod DTO — pindahan dari lib/validation & schemas)
│   └── lhp/ (calc, efficiency, shift, size, kode)
├── components/                   # komponen UI reusable (dari kedua SPA)
├── middleware.ts                 # guard route (permission)
└── ...
```

## 3. Pemetaan Endpoint Lama → Baru

### 3.1 auth-backend → `app/api/auth/*`

| Lama (nginx) | Internal Express | Baru (Next) | Guard |
|---|---|---|---|
| `POST /api/auth/user/login` | `/user/login` | `POST /api/auth/user/login` | public |
| `POST /api/auth/user/now/refresh` | `/user/now/refresh` | `POST /api/auth/user/now/refresh` | public |
| `GET /api/auth/user/now` | `/user/now` | `GET /api/auth/user/now` | auth |
| `PATCH /api/auth/user/now` | `/user/now` | `PATCH /api/auth/user/now` | auth |
| `DELETE /api/auth/user/now` | `/user/now` | `DELETE /api/auth/user/now` | auth |
| `POST/GET/PATCH/DELETE /api/auth/user` | `/user` | `…/api/auth/user` | `users:manage` |
| `GET /api/auth/user/directory` | `/user/directory` | `…/user/directory` | `users:read` |
| `GET/PUT /api/auth/user/permission-overrides` | `/user/permission-overrides` | `…/user/permission-overrides` | `users:manage` |
| `GET /api/auth/role` | `/role` | `…/api/auth/role` | auth |
| `POST/PATCH/DELETE /api/auth/role` | `/role` | `…/api/auth/role` | `roles:manage` |
| `GET /api/auth/permission` | `/permission` | `…/api/auth/permission` | auth |
| `PUT /api/auth/permission/role` | `/permission/role` | `…/permission/role` | `roles:manage` |

Detail payload/response: [`backend/auth-backend.md`](auth-backend.md).

### 3.2 csServices → `app/api/cs/produksi/*`

Endpoint utama (prefix `/api/cs/produksi`): lihat
[`backend/csServices.md`](csServices.md) untuk tabel lengkap. Ringkas:

| Grup | Endpoint | Guard |
|---|---|---|
| Entry (per modul) | `POST /{ring-satu,ring-dua,ring-tiga,djg,se,gnm}` | `production:entry:create` |
| Entry | `GET /{modul}` | `dashboard:access` |
| Entry | `PUT /{modul}/:id` | `production:entry:update` |
| Entry | `DELETE /{modul}/:id` | `production:entry:delete` |
| Dashboard | `GET /dashboard/stats` | `dashboard:access` |
| Dashboard | `GET /dashboard/all-data` | `dashboard:access` (heavy) |
| LHP | `GET /lhp`, `GET /lhp/export` | `lhp:read` |
| LHP | `GET /lhp/master-catalog` | `production:entry:create` |
| LHP master | `GET/POST/PUT/DELETE /lhp/master/kode` | `lhp:master:read` / `lhp:master:manage` |
| LHP master | `GET/POST/PUT /lhp/master/mesin-alias` | `lhp:master:read` / `lhp:master:manage` |
| LHP master | `GET /lhp/master/nama-mc` | `lhp:master:read` |
| LHP master | `GET /lhp/master/jobdesc-options` | `production:entry:access` |
| Efficiency | `GET /lhp/efficiency/{entities,daily,recap}` | `lhp:read` (heavy) |
| History | `GET /recent-history/me` | auth |
| Logs | `GET /logs`, `/logs/errors`, `/logs/audit` | `dashboard:access` (heavy) |
| Health | `GET /health` | public |

## 4. Pemetaan Halaman Lama → Route Next.js

### 4.1 dashboard (state tab → route)
| Tab lama | Route Next usulan | Permission |
|---|---|---|
| overview | `/dashboard` | `dashboard:access` |
| ring1/ring2/ring3/djg/se/gnm | `/dashboard/{modul}` | `dashboard:access` |
| lhp (menu) | `/dashboard/lhp` | `lhp:read` |
| lhp-normal | `/dashboard/lhp/normal` | `lhp:read` |
| lhp-eff-mesin / operator | `/dashboard/lhp/efisiensi/{machine,operator}` | `lhp:read` |
| lhp-rekap-mesin / operator | `/dashboard/lhp/rekap/{machine,operator}` | `lhp:read` |
| master-kode-lhp | `/dashboard/master/kode-lhp` | `lhp:master:read` |
| master-mesin-alias | `/dashboard/master/mesin-alias` | `lhp:master:read` |
| users | `/dashboard/users` | `users:manage` |
| roles | `/dashboard/roles` | `roles:manage` |

### 4.2 production-entry-website (react-router → App Router)
| Route lama | Route Next | Permission |
|---|---|---|
| `/` | `/` (Landing) | `production:entry:access` |
| `/profile` | `/profile` | auth |
| `/ring-1` | `/ring-1` | `production:entry:access` |
| `/ring-2` | `/ring-2` | idem |
| `/ring-3` | `/ring-3` | idem |
| `/se` | `/se` | idem |
| `/djg` | `/djg` | idem |
| `/gnm` | `/gnm` | idem |

## 5. Strategi Migrasi Bertahap (usulan urutan)

**Fase 0 — Persiapan**
- Scaffold `jfi-next` (App Router + TS + Tailwind + mysql2 + zod + jwt).
- Pindahkan `lib/db.ts` (dua koneksi: auth_db + cs_db) & skema migrasi idempotent
  (pindahan `db/migrate.ts` kedua backend).

**Fase 1 — Auth (fondasi)**
- Port endpoint `/api/auth/*` (login, refresh, now, user, role, permission).
- Port token service + permission guard + seed roles/permissions.
- Verifikasi: token yang dihasilkan bisa diverifikasi oleh kode csServices yang
  di-port (klaim sama).

**Fase 2 — API Produksi & LHP**
- Port semua endpoint csServices (`app/api/cs/produksi/**`) + validasi zod +
  perhitungan LHP/efisiensi (`lib/lhp/*`).
- Port loggers (api/error/audit) & rate limiting.
- Verifikasi terhadap `csServices/docs/openapi.yml` (kontrak).

**Fase 3 — Frontend Entry Operator**
- Port halaman entry (Landing, form per area) sebagai client components.
- Port komponen form (FormCard, Field, NumberField, SelectField, ShiftSelector,
  TimeTracker, ActionBar, Banners) + draft autosave.
- Verifikasi alur login → submit → sukses.

**Fase 4 — Frontend Dashboard**
- Port Sidebar/Header/layout + semua view (Overview, ProductionModule, LHP,
  Efisiensi, Master, Users, Roles).
- Port chart (Chart.js), export Excel, filter tanggal, modal CRUD.

**Fase 5 — Konsolidasi & Deploy**
- `middleware.ts` untuk guard route berdasarkan permission.
- Hapus nginx path-map lama; deploy satu app (mis. `next start` di belakang
  reverse proxy / tunnel).
- Uji end-to-end + bandingkan dengan perilaku lama.

**Fase 6 — Verifikasi & Cutover**
- Uji end-to-end + bandingkan dengan perilaku lama.
- Jalankan checklist paritas di §7 dokumen ini.

## 6. Risiko & Perhatian

- **Kontrak API**: frontend lama bergantung pada envelope **dua bentuk berbeda** —
  auth-backend `{status,data,message}` dan csServices **flat** `{data,pagination}`/
  `{message}` — serta path `/api/cs/...`. Ubah bersamaan atau pertahankan.
- **Shared JWT**: klaim token (`role_name`, `permissions[]`, `sub`) harus identik
  agar guard permission tetap benar.
- **Seed data besar**: `cs_kode_lhp` (~2992 baris) & `cs_mesin_alias` di-seed saat
  boot; pastikan mekanisme seed idempotent ikut dipindah.
- **Rate limiting & trust proxy**: perilaku limiter bergantung topologi proxy;
  sesuaikan saat pindah ke Next.js (satu app, bukan multi-service).
- **Foreman scoping**: logika area per `role_name` (FOREMAN_RING_1…FOREMAN_DJG)
  hanya menggating baca LHP — jangan hilang saat port.
- **`operator_id` snapshot**: bukan FK DB; resolusi nama lewat auth-backend. Di
  Next.js bisa jadi query internal langsung.

## 7. Checklist Verifikasi (paritas)

- [ ] Login/logout, refresh token, getMe mengembalikan `role_name` + `permissions`.
- [ ] CRUD user/role/permission + overrides ALLOW/DENY.
- [ ] Entry: POST/GET/PUT/DELETE 6 modul sesuai permission.
- [ ] Dashboard stats + all-data + filter tanggal + auto-refresh.
- [ ] LHP: report, export, master-catalog, efisiensi (entities/daily/recap).
- [ ] LHP master CRUD (kode + mesin alias) + jobdesc-options.
- [ ] Logs (api/error/audit) terisi & bisa dibaca.
- [ ] Guard permission: 401 tanpa token, 403 tanpa permission, ADMIN bypass.
- [ ] Seed idempotent (roles/permissions/kode_lhp/mesin_alias).
