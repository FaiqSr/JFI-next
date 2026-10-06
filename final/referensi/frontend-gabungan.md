# Frontend Gabungan — Dashboard + Entry Website

> **Dokumen gabungan** dari [`dashboard.md`](dashboard.md) dan
> [`production-entry-website.md`](production-entry-website.md). Menggabungkan
> **dua frontend** (dashboard admin + entry website operator) menjadi **satu
> aplikasi Next.js** dengan **dua area route**:
>
> - **`/dashboard/*`** — admin/management/foreman (analitik, LHP, master, user, role).
> - **`/entry/*`** — operator produksi (input lembar kerja per area).
>
> Sumber: `JFI-Backend/dashboard` (React 19 + Vite SPA) dan
> `JFI-Backend/production-entry-website` (React + Vite SPA + react-router).
> Dokumen ini mendeskripsikan **kode apa adanya**, lalu menutup dengan rencana gabung.

---

## Daftar Isi

1. [Ringkasan & Perbandingan Dua App](#1-ringkasan--perbandingan-dua-app)
2. [Target Arsitektur: Satu Next.js, Dua Area](#2-target-arsitektur-satu-nextjs-dua-area)
3. [Bagian A — Dashboard (Admin)](#3-bagian-a--dashboard-admin)
   - 3.1 [Stack & Arsitektur](#31-stack--arsitektur-dashboard)
   - 3.2 [Auth & Permission](#32-auth--permission-dashboard)
   - 3.3 [Endpoint yang Dikonsumsi (46)](#33-endpoint-yang-dikonsumsi-dashboard-46)
   - 3.4 [Layout & Navigasi](#34-layout--navigasi-dashboard)
   - 3.5 [Daftar Halaman / View (17 tab)](#35-daftar-halaman--view-dashboard)
4. [Bagian B — Entry Website (Operator)](#4-bagian-b--entry-website-operator)
   - 4.1 [Stack & Arsitektur](#41-stack--arsitektur-entry)
   - 4.2 [Auth & Permission](#42-auth--permission-entry)
   - 4.3 [Endpoint yang Dikonsumsi (12)](#43-endpoint-yang-dikonsumsi-entry-12)
   - 4.4 [Layout, Komponen & Alur Operator](#44-layout-komponen--alur-operator)
   - 4.5 [Daftar Halaman (7)](#45-daftar-halaman-entry)
5. [Titik Gabung & Perbedaan Kunci](#5-titik-gabung--perbedaan-kunci)
6. [Catatan Migrasi ke Next.js](#6-catatan-migrasi-ke-nextjs)
7. [Ringkasan](#7-ringkasan)

---

## 1. Ringkasan & Perbandingan Dua App

Dua SPA ini melayani **dua peran berbeda** atas **backend yang sama** (csServices +
auth-backend), dan akan hidup berdampingan sebagai **dua area** dalam satu Next.js.

| Aspek | **dashboard** | **production-entry-website** |
|---|---|---|
| Peran | Admin / management / foreman | Operator produksi |
| Tujuan | Analitik, monitoring, LHP, master, user, role | Input lembar kerja (worksheet) |
| Routing | **State `activeTab`** (17 `TabId`), tanpa router | **react-router-dom** (9 route) |
| Jumlah halaman | 12 view → **17 tab** | **7 halaman** |
| Jumlah endpoint | **46** | **12** |
| Basis path (nginx) | `/dashboard/` | `/` (root) |
| Chart | Chart.js + react-chartjs-2 | — |
| Excel | SheetJS (`xlsx`) | — |
| Font | Plus Jakarta Sans | Segoe UI / Georgia |
| Warna dasar | slate (monokrom) | `#F9F9F9` / zinc |
| Draft autosave | — | `useDraft` (localStorage) |
| Token storage | `jfi_access_token` / `jfi_refresh_token` | `jfi_entry_access_token` / `jfi_entry_refresh_token` |
| Permission gate | `dashboard:access`, `lhp:read`, … | `production:entry:access` |
| Refresh 401 | sekali + handler global | single-flight + event `jfi-entry:unauthorized` |

**Kesamaan (fondasi gabungan):**
- React 19 + Vite + TypeScript + Tailwind **v3** (via PostCSS).
- JWT access + refresh di `localStorage`; auto-refresh saat 401.
- Otorisasi berbasis **permission code** dengan bypass `ADMIN` / `*`.
- Envelope API: auth `{ status, data }` (di-unwrap), cs **flat** (`{ data, pagination }`).
- `VITE_API_BASE_URL` (build-time), satu origin di balik nginx.

---

## 2. Target Arsitektur: Satu Next.js, Dua Area

```
                        ┌──────────────────────────────────────────┐
                        │        Next.js (satu app, App Router)      │
                        │                                            │
   operator ──────────► │  /entry/*        (dari production-entry)   │
                        │   /entry           Landing (katalog)       │
                        │   /entry/ring-1…3 /se /djg /gnm            │
                        │   /entry/profile                           │
                        │                                            │
   admin ─────────────► │  /dashboard/*    (dari dashboard)          │
                        │   /dashboard        Overview               │
                        │   /dashboard/ring-1…3 /djg /se /gnm        │
                        │   /dashboard/lhp/*  (normal, efisiensi)    │
                        │   /dashboard/master/* (kode, mesin-alias)  │
                        │   /dashboard/users  /roles                 │
                        │                                            │
   login ─────────────► │  /login           (dipakai kedua area)     │
                        └────────────────┬───────────────────────────┘
                                         │  Route Handlers /api/*
                                         ▼
                          csServices + auth-backend (gabung → satu backend)
```

**Prinsip gabung:**
1. **Satu layout bersama** untuk shell (sidebar/header admin; wrapper sempit operator)
   dipilih per-area lewat route group (`app/(dashboard)/layout.tsx` vs `app/(entry)/layout.tsx`).
2. **Satu util auth & fetch** (`lib/http.ts`, `lib/auth.ts`, `tokenStore`) dipakai kedua
   area — menggantikan dua implementasi yang berbeda (dashboard punya `client.ts`+`auth.ts`;
   entry punya `http.ts`+`auth.ts`).
3. **Satu util permission** (`hasPermission`) dengan seluruh kode permission digabung.
4. **Komponen presentasional** yang sudah dipakai (atau mirip) di dua app disatukan:
   form primitif (Field/Select/Number/TextArea), tabel, modal, dialog, banner.
5. **Login bersama** — satu halaman login yang, setelah sukses, mengarahkan ke area
   sesuai permission (`dashboard:access` → `/dashboard`; `production:entry:access` → `/entry`).

---

## 3. Bagian A — Dashboard (Admin)

### 3.1 Stack & Arsitektur (dashboard)

**Dependensi runtime:** `react ^19.2.8`, `react-dom ^19.2.8`, `chart.js ^4.5.1`,
`react-chartjs-2 ^5.3.1`, `lucide-react ^1.33.0`, `xlsx ^0.18.5`.
**Dev:** `vite ^8.2.0`, `@vitejs/plugin-react ^6.0.4`, `typescript ~6.0.2`,
`tailwindcss ^3.4.17` (PostCSS), `oxlint ^1.75.0`.
**Tidak ada** react-router / redux / react-query / axios.

**Scripts:** `npm run dev` (Vite, `http://localhost:5173/dashboard/`),
`npm run build` (`tsc -b && vite build`), `npm run lint` (oxlint), `npm run preview`.
Verifikasi = `npm run lint && npx tsc -b` (tanpa test suite).

**`vite.config.ts`:** `plugins:[react()]`, `server.port = 5173`, **`base: '/dashboard/'`**.

**TypeScript ketat (`tsconfig.app.json`):** `verbatimModuleSyntax` (wajib `import type`),
`noUnusedLocals`/`noUnusedParameters`, `erasableSyntaxOnly` (**tanpa** `enum`/`namespace`/
parameter properties), `noFallthroughCasesInSwitch`, target `es2023`.

**Env (`src/api/base.ts`):**
```ts
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost/';
```
Build-time (di-inline Vite); ubah `.env` → perlu rebuild. Docker `--build-arg VITE_API_BASE_URL`.

**Routing — state, bukan router:**
```ts
const [activeTab, setActiveTab] = useState<TabId>('overview');
```
`TabId` = union 17 nilai di `src/tabs.ts` + `TAB_TITLES: Record<TabId, string>`.
Konten `<main>` di-`switch` lewat `{activeTab === '…' && <View/>}`. Tidak ada URL —
refresh browser kembali ke `overview`. Dua guard memaksa `overview` bila tab tak diizinkan:
```ts
if (!canAccessLhp && activeTab.startsWith('lhp')) setActiveTab('overview');
if (!canAccessMaster && activeTab.startsWith('master')) setActiveTab('overview');
```

**Struktur folder (`src/`):** `App.tsx` (root, 647 baris, semua state global) · `tabs.ts` ·
`api/{base,client,auth,lhp,lhpMaster}.ts` · `auth/{token,permission}.ts` ·
`components/{Charts/*,DataTable,DetailModal,Dialog,EditRecordModal,Header,MetricCard,ModuleHeader,Sidebar}` ·
`types/{index,lhp,lhpEfficiency,lhpMaster}.ts` ·
`utils/{areas,dateRange,excelExporter,lhpExport,lhpPeriod,moduleFields,moduleLabels,roleHome}.ts` ·
`views/*` (+ `views/home/{ManagementHome,ForemanHome}`) · `styles/index.css`.

**Styling:** Tailwind v3 (PostCSS). Font **Plus Jakarta Sans**. Palet monokrom slate;
chroma hanya semantik (emerald/red/amber). Kelas komponen `@layer components`:
`.card-panel`, `.btn` (+`.btn-primary/.btn-secondary/.btn-soft/.btn-danger`,
ukuran `.btn-compact/.btn-default/.btn-primary-size`), `.control/.control-label/.control-input`,
`.eyebrow`, `.field/.field-label/.field-input`, `.table-header/.table-cell`.
Token lengkap di `DESIGN.md` (v2.0).

### 3.2 Auth & Permission (dashboard)

**Token (`src/auth/token.ts`)** — localStorage: `jfi_access_token`, `jfi_refresh_token`.
`tokenStore`: `getAccessToken/getRefreshToken/setTokens/setAccessToken/clear`.

**State auth (`App.tsx`):** `loading | loggedOut | loggedIn`.

**Alur login:** `login()` → `setTokens()` → `getMe()` → gate `dashboard:access`
(gagal → `clear()` + throw `"Akun ini tidak memiliki izin akses ke dashboard."`) →
`loggedIn` + `setActiveTab('overview')`.

**Refresh on 401 — DUA jalur:**
1. `api/client.ts → fetchJson` (dipakai `api.*`, `lhp.ts`, `lhpMaster.ts`): pada 401,
   `refreshAccess()` (refresh token) → retry **sekali** → gagal → `clear()` +
   `onUnauthorized()` (handler global `setUnauthorizedHandler` di-set `App` → logout).
2. `api/auth.ts → authFetch`/`authFetchPaginated`: **tidak** refresh; baca token dari
   `localStorage.getItem('jfi_access_token')`; 401 → `ApiError(401, message)`.
   `login`/`refresh` tanpa header Authorization. `ApiError extends Error { status }`;
   gagal koneksi → `ApiError(0, 'Tidak dapat terhubung ke server. Cek koneksi.')`.

**Permission (`src/auth/permission.ts`):**
```ts
DASHBOARD_PERMISSION='dashboard:access'; LHP_READ_PERMISSION='lhp:read';
USERS_MANAGE_PERMISSION='users:manage'; ROLES_MANAGE_PERMISSION='roles:manage';
LHP_MASTER_READ_PERMISSION='lhp:master:read'; LHP_MASTER_MANAGE_PERMISSION='lhp:master:manage';
PRODUCTION_DELETE_PERMISSION='production:entry:delete';
PRODUCTION_UPDATE_PERMISSION='production:entry:update';

hasPermission(user, code) = user && (user.role_name==='ADMIN' || permissions.includes('*') || permissions.includes(code))
```

**Flag turunan di `App.tsx`:**

| Flag | Syarat | Dipakai untuk |
|---|---|---|
| `canAccessDashboard` | `dashboard:access` | Gate login & sesi. |
| `canAccessLhp` | `lhp:read` | Tab `lhp*` + kategori Laporan. |
| `canAccessMaster` | `lhp:master:read` | Tab `master-*` + kategori Master Data. |
| `canManageUsers` (`isAdmin`) | `users:manage` | Tab `users` + Settings. |
| `canManageRoles` | `roles:manage` | Tab `roles` + Settings. |
| `canDelete` | `production:entry:delete` | Tombol Hapus tabel produksi. |
| `canUpdate` | `production:entry:update` | Tombol Edit tabel produksi. |
| `canManageMaster` | `lhp:master:manage` | CRUD di master. |

### 3.3 Endpoint yang Dikonsumsi (dashboard, 46)

Semua URL relatif terhadap `API_BASE_URL`. `buildQuery` membuang nilai falsy.
Produksi list: `page` default 1, `pageSize` default 15.

#### 3.3.1 Auth (`src/api/auth.ts`) — 15

`authFetch` unwrap `{ data: T }`; `authFetchPaginated` pertahankan `{ data, pagination }`.

| # | Method | URL | Query | Body | Respons | Pemanggil |
|---|---|---|---|---|---|---|
| 1 | POST | `/api/auth/user/login` | — | `{username,password}` | `{accessToken,refreshToken}` | `App.handleLogin` |
| 2 | POST | `/api/auth/user/now/refresh` | — | `{refreshToken}` | `{accessToken}` | `App.tryRefresh`, `client.refreshAccess` |
| 3 | GET | `/api/auth/user/now` | — | — | `AuthUser` | `App.validateSession/handleLogin` |
| 4 | GET | `/api/auth/user` | `page,pageSize,search` | — | `{rows,total}` | `UsersView` |
| 5 | GET | `/api/auth/role` | `page,pageSize,search` | — | `{rows,total}` | `UsersView`,`RolesView` |
| 6 | POST | `/api/auth/role` | — | `{name,description}` | `Role` | `RolesView` |
| 7 | PATCH | `/api/auth/role?id=` | `id` | `{name?,description?}` | `Role` | `RolesView` |
| 8 | DELETE | `/api/auth/role?id=` | `id` | — | void | `RolesView` |
| 9 | GET | `/api/auth/permission` | — | — | `Permission[]` | `RolesView`,`UsersView` |
| 10 | PUT | `/api/auth/permission/role?id=` | `id` | `{permissions:string[]}` | `{role_id,permissions}` | `RolesView` |
| 11 | GET | `/api/auth/user/permission-overrides?user_id=` | `user_id` | — | `{user_id,overrides}` | `UsersView` |
| 12 | PUT | `/api/auth/user/permission-overrides?user_id=` | `user_id` | `{overrides}` | `{user_id,overrides}` | `UsersView` |
| 13 | PATCH | `/api/auth/user?id=` | `id` | `{username?,full_name?,password?,role_id?}` | `AuthUser` | `UsersView` |
| 14 | DELETE | `/api/auth/user?id=` | `id` | — | void | `UsersView` |
| 15 | POST | `/api/auth/user` | — | `{username,password,full_name,role_id}` | `AuthUser` | `UsersView` |

#### 3.3.2 Produksi / Dashboard (`src/api/client.ts`) — 19

`fetchJson` menangani 401→refresh→retry. List = `Paginated<T>` = `{data,pagination:{page,pageSize,total,totalPages}}`.

| # | Method | URL | Query | Body | Pemanggil |
|---|---|---|---|---|---|
| 16 | GET | `/api/cs/produksi/dashboard/stats` | `dateFrom,dateTo,module` | — | `App.fetchData` |
| 17 | GET | `/api/cs/produksi/ring-satu` | `search,dateFrom,dateTo,page,pageSize` | — | tab ring1 |
| 18 | GET | `/api/cs/produksi/ring-dua` | idem | — | tab ring2 |
| 19 | GET | `/api/cs/produksi/ring-tiga` | idem | — | tab ring3 |
| 20 | GET | `/api/cs/produksi/djg` | idem | — | tab djg |
| 21 | GET | `/api/cs/produksi/se` | idem | — | tab se |
| 22 | GET | `/api/cs/produksi/gnm` | idem | — | tab gnm |
| 23–28 | DELETE | `/api/cs/produksi/{modul}/<id>` | — | — | `DataTable.onDelete` |
| 29–34 | PUT | `/api/cs/produksi/{modul}/<id>` | — | payload modul | `App.handleSaveEdit` |

> `module` di stats hanya diisi bila user **foreman** (`module = home.area`), else `undefined`
> → ini yang membuat `ForemanHome` ter-scope area.
> Payload PUT dibentuk `toPayload(module, edits)` dari `utils/moduleFields.ts` (field id/createdAt/operator di-drop).

#### 3.3.3 LHP (`src/api/lhp.ts`) — 3

Payload polos tanpa wrapper `status`; pakai `fetchJson`.

| # | Method | URL | Query | Respons | Pemanggil |
|---|---|---|---|---|---|
| 35 | GET | `/api/cs/produksi/lhp` | `area,dateFrom,dateTo,search,page=1,pageSize=50` | `{data:LhpRow[],summary,pagination}` | `LhpView.load` |
| 36 | GET | `/api/cs/produksi/lhp/export` | `area,dateFrom,dateTo,search` | `{data,summary,truncated}` (cap 5000) | `LhpView.handleExport` |
| 37 | GET | `/api/cs/produksi/lhp/efficiency/<view>` | `entity,area,search,page,pageSize` + `month` **atau** `dateFrom,dateTo` + `entityKey,machineKey` | `EfficiencyResponse` | `LhpEfficiencyView` |

> #37: `view ∈ entities|daily|recap`; `entity ∈ machine|operator`; `recap` kirim `month`,
> `entities/daily` kirim `dateFrom+dateTo`; `daily` (baris diklik) tambah `entityKey`
> (+ `machineKey` untuk operator+recap). Respons: `{data,summary,metadata,pagination,period:{dateBasis:'created_at'},unit:'minutes',complete,sourceCount,warnings[]}`.

#### 3.3.4 LHP Master (`src/api/lhpMaster.ts`) — 9

List = `{data,pagination}`; endpoint tulis jawab `{message}`.

| # | Method | URL | Query | Body | Pemanggil |
|---|---|---|---|---|---|
| 38 | GET | `/api/cs/produksi/lhp/master/kode` | `area,search,page=1,pageSize=25` | — | `MasterKodeLhpView` |
| 39 | POST | `/api/cs/produksi/lhp/master/kode` | — | `KodeLhpPayload` | `MasterKodeLhpView` |
| 40 | PUT | `/api/cs/produksi/lhp/master/kode` | — | `{key,data}` | `MasterKodeLhpView` |
| 41 | DELETE | `/api/cs/produksi/lhp/master/kode` | — | `KodeLhpKey` (body) | `MasterKodeLhpView` |
| 42 | GET | `/api/cs/produksi/lhp/master/mesin-alias` | `area,search,page=1,pageSize=25` | — | `MasterMesinAliasView` |
| 43 | GET | `/api/cs/produksi/lhp/master/nama-mc` | `area` | — | `MasterMesinAliasView` |
| 44 | GET | `/api/cs/produksi/lhp/master/jobdesc-options` | `area` | — | `App` (edit ring/se) |
| 45 | POST | `/api/cs/produksi/lhp/master/mesin-alias` | — | `MesinAliasPayload` | `MasterMesinAliasView` |
| 46 | PUT | `/api/cs/produksi/lhp/master/mesin-alias` | — | `{key,data}` | `MasterMesinAliasView` |

> **Tidak dikonsumsi** dashboard: `/dashboard/all-data`, `/lhp/master-catalog`,
> `/recent-history/me`, `/logs*`, `/health`.

#### 3.3.5 Peta endpoint → pemanggil (dashboard)

| View/Komponen | Endpoint |
|---|---|
| `App` | #1,#2,#3,#16,#44 |
| `UsersView` | #4,#5,#9,#11,#12,#13,#14,#15 |
| `RolesView` | #5,#6,#7,#8,#9,#10 |
| `ProductionModuleView` (via `App`) | #17–#22, #23–#28, #29–#34 |
| `LhpView` | #35,#36 |
| `LhpEfficiencyView` | #37 |
| `MasterKodeLhpView` | #38–#41 |
| `MasterMesinAliasView` | #42,#43,#45,#46 |

### 3.4 Layout & Navigasi (dashboard)

**Struktur `App.tsx`:**
```
loading   → splash "Memuat dashboard..." (logo JFI)
loggedOut → <LoginView onLogin={handleLogin}/>
loggedIn  → <div flex min-h-dvh bg-slate-50>
              overlay mobile (sidebarOpen & < lg)
              <Sidebar .../>  (280px, off-canvas < lg)
              <div flex-1 flex-col>
                <Header title={headerTitle} onToggleSidebar/>
                <main p-6 lg:p-8><div max-w-[1440px]>
                  banner error + "Coba Lagi" (→fetchData)
                  {activeTab==='…' && <View/>}
                </div></main>
              <DetailModal/>  {editTarget && <EditRecordModal/>}
```

**State global `App`:** `auth`, `activeTab`, `sidebarOpen`, `error`, `loading`,
`dateRange`, `stats`, `jobDescByArea`, `modalData`, `editTarget`, `editSaving`,
`editError`, `reloadTokens`.

**Efek penting:** validasi sesi saat mount · `setUnauthorizedHandler` (logout paksa 401) ·
fetch stats + `setInterval(fetchData, 30000)` (**auto-refresh 30s, hanya stats**) ·
muat `jobDescByArea` (`Promise.all(LHP_AREAS.map(listJobdescOptions))`) · dua guard tab.

**Sidebar (`components/Sidebar.tsx`)** — 280px, putih, `sticky top-0`, `100dvh`;
< lg → drawer off-canvas. Brand chip "JFI" + "JEIL FAJAR INDONESIA" + "Dashboard Produksi".
Item **Dashboard** (selalu). Kategori collapsible:
- **Dashboard Production** — `ring1`,`ring2`,`ring3`,`se`,`djg`,`gnm` (selalu).
- **Laporan** — `lhp` (bila `lhpAccess` = `lhp:read`).
- **Master Data** — `master-kode-lhp` (label "Tabel Effisien"), `master-mesin-alias`
  (label "Tabel Job Desc") (bila `masterAccess` = `lhp:master:read`).
- **Settings** — `users` (bila `users:manage`), `roles` (bila `roles:manage`); kategori
  disembunyikan bila kosong.
Footer: avatar inisial, nama + `@username`, tombol logout (`.btn-danger`).

**Header (`components/Header.tsx`)** — sticky `top-0 z-20`, backdrop-blur; tombol
hamburger (`< lg` saja) + `<h1>` judul = `headerTitle`.

**Modal & dialog:**
- `DetailModal` — read-only, 4 seksi (Informasi & SO · Spesifikasi Produk & Material ·
  Waktu & Output · Breakdown Non-Produktif), kontrol `modalData`.
- `EditRecordModal` — form edit record; field dari `utils/moduleFields.ts`
  (`moduleFieldsWithJobDesc`); validasi required + noted-hints (`ENUM_NOTED_RULES`);
  seksi `identitas→material→waktu→downtime→hasil→catatan`; Total Stop otomatis;
  tutup Escape/overlay; catatan "Nama operator tidak dapat diubah dari dashboard."
- `Dialog` — imperatif: `confirmDialog`, `alertDialog`, `promptDialog` (mount manual
  `createRoot` ke `document.body`).
- Modal inline di view: master kode, master mesin-alias, users (+ override), roles (+ izin).

**Daftar tab + permission:**

| TabId | TAB_TITLES | Label Sidebar | Kategori | Permission |
|---|---|---|---|---|
| `overview` | Dashboard | Dashboard | mandiri | `dashboard:access` |
| `ring1`..`ring3` | Ring 1/2/3 | idem | Dashboard Production | `dashboard:access` |
| `djg` | Double Jacket Gasket | idem | Dashboard Production | `dashboard:access` |
| `se` | Sealing Element | idem | Dashboard Production | `dashboard:access` |
| `gnm` | Gasket Non Metal | idem | Dashboard Production | `dashboard:access` |
| `lhp` | Laporan LHP | LHP | Laporan | `lhp:read` |
| `lhp-normal` | LHP Normal | — | — | `lhp:read` |
| `lhp-eff-mesin` | Efisiensi Mesin | — | — | `lhp:read` |
| `lhp-eff-operator` | Efisiensi Operator | — | — | `lhp:read` |
| `lhp-rekap-mesin` | Rekap Efisiensi Mesin | — | — | `lhp:read` |
| `lhp-rekap-operator` | Rekap Efisiensi Operator | — | — | `lhp:read` |
| `master-kode-lhp` | Tabel Effisien | Tabel Effisien | Master Data | `lhp:master:read` / `lhp:master:manage` |
| `master-mesin-alias` | Tabel Job Desc | Tabel Job Desc | Master Data | `lhp:master:read` / `lhp:master:manage` |
| `users` | User Management | User Management | Settings | `users:manage` |
| `roles` | Role & Hak Akses | Role & Hak Akses | Settings | `roles:manage` |

> Sub-tab LHP tidak muncul di sidebar; dicapai via `LhpReportsView` (`onOpen(report)`).

### 3.5 Daftar Halaman / View (dashboard)

12 file view (10 di `views/`, 2 di `views/home/`) → merender **17 tab**.

| # | View | Tab | Tujuan & endpoint | Fitur utama |
|---|---|---|---|---|
| 1 | `LoginView` | (loggedOut) | Login; via `App.handleLogin` (#1,#3) | validasi klien, banner error, branding |
| 2 | `OverviewView` | `overview` | Header + filter periode; delegasi ke Management/Foreman (stats dari `App` #16) | preset tanggal, date input, Terapkan/Reset, chip area/periode/role |
| 2a | `home/ManagementHome` | — | KPI + analitik lintas lini | 4 KPI, `ModuleShareCard`→`onSelectTab('lhp')`, `ModuleDistributionChart`, `NonProductiveBreakdownChart`, `TopOperatorsChart`, `RecentActivitiesCard` |
| 2b | `home/ForemanHome` | — | KPI + analitik ter-scope area | 4 KPI (termasuk "Lini Produksi"), `NonProductiveBreakdownChart`, `TopOperatorsChart`, `RecentActivitiesCard` |
| 3 | `ProductionModuleView` | `ring1..gnm` | Shell 6 modul; list #17–22, delete #23–28, update #29–34 | 3 level (page header, KPI strip, `DataTable`), `key`+`hideHeader` |
| 4 | `LhpReportsView` | `lhp` | Menu pemilih laporan | 3 grup kartu (Normal, Efisiensi×2, Rekap×2) |
| 5 | `LhpView` | `lhp-normal` | LHP Normal (#35, #36) | filter area/bulan/rentang/kata kunci, KPI, tabel `LHP_COLUMNS`, ekspor Excel |
| 6 | `LhpEfficiencyView` | `lhp-eff-*`,`lhp-rekap-*` | Efisiensi/rekap mesin/operator (#37) | mode entities→daily→recap, footer total, ekspor, warnings, `AbortController` |
| 7 | `MasterKodeLhpView` | `master-kode-lhp` | CRUD KODE (#38–#41) | filter area, modal form, hapus via key komposit |
| 8 | `MasterMesinAliasView` | `master-mesin-alias` | CRUD job desc alias (#42,#43,#45,#46) | filter area + Nama MC, modal form |
| 9 | `UsersView` | `users` | Manajemen pengguna (#4,#5,#9,#11–#15) | tambah, ubah role inline, reset sandi, hapus, override ALLOW/DENY per-user |
| 10 | `RolesView` | `roles` | Role & hak akses (#5,#6–#10) | CRUD role (ADMIN terproteksi), set izin checkbox |

**Detail penting:**
- **Home context (`utils/roleHome.ts` + `utils/areas.ts`):**
  `FOREMAN_ROLE_TO_AREA`: `FOREMAN_RING_1→RING_1`, `FOREMAN_RING_2→RING_2`,
  `FOREMAN_RING_3→RING_3`, `FOREMAN_SE→SE`, `FOREMAN_DJG→DJG` (tidak ada `FOREMAN_GNM` →
  GNM selalu management). Foreman → judul "Dashboard {area}", stats ter-scope `module`.
- **Konfigurasi 6 modul di `App.tsx`:**

| Tab | moduleKey | Ikon | Label | Title | fgKey | rejectKey |
|---|---|---|---|---|---|---|
| ring1 | `ring1` | `Disc` | Ring 1 | Produksi Ring 1 | `finishGoodFG` | `reject` |
| ring2 | `ring2` | `CircleDot` | Ring 2 | Produksi Ring 2 | `finishGoodFG` | `reject` |
| ring3 | `ring3` | `Disc` | Ring 3 | Produksi Ring 3 | `finishGoodFG` | `reject` |
| djg | `djg` | `Boxes` | DJG | Produksi DJG | `fg` | `reject` |
| se | `se` | `ShieldCheck` | SE | Produksi SE | `finishGoodFG` | `reject` |
| gnm | `gnm` | `Boxes` | GNM | Produksi GNM | `finishGoodFG` | `reject` |

- **Kolom tabel per modul:** Ring 1/2: Waktu, SO, Operator, Produk, Size, Class, Mulai,
  Selesai, FG. Ring 3: + Job Description. DJG: + Tipe Produk, ID, OD, Metal, Filler.
  SE: Jobdesc, Size, Class, Hoop, Filler. GNM: Job Description, Size, Class, Type 1/2, Thickness.
- **`DataTable`** — dua mode: **server** (`server.fetcher`: search debounce 300ms,
  filter tanggal, paginasi server, skeleton, guard request-id, export 100 baris) dan
  **client** (filter/sort/paginasi in-memory). Aksi baris: Detail, Edit, Hapus.

---

## 4. Bagian B — Entry Website (Operator)

### 4.1 Stack & Arsitektur (entry)

**Teknologi:** `vite ^8.2.2`, `react ^19.2.8`, `react-dom ^19.2.8`,
**`react-router-dom ^7.18.2`**, `typescript ~6.0.2`, Tailwind **v3** (`^3.4.17`, PostCSS),
ESLint + typescript-eslint, Vitest `^5.0.0`.

**Scripts:** `npm run dev` (Vite 5173), `npm run build` (`tsc -b && vite build`),
`npm run lint` (eslint), `npm run test` (vitest), `npm run preview`.
`vite.config.ts`: `plugins:[react()]`, `server.port=5173`, **`base='/'`**.
`tsconfig.app.json`: **tanpa `strict`**, tetapi **`verbatimModuleSyntax` aktif** (wajib `import type`).

**Env (`src/lib/base.ts`):**
```ts
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://jfi.faiqsr.my.id/'
```
Build-time. **Nuance:** default berakhir `/`, sedangkan URL dibentuk
`${API_BASE_URL}/api/...` → fallback menghasilkan `//api/...` (double slash). Saat migrasi
normalisasi base (strip trailing slash).

**Routing (react-router-dom v7)** — `BrowserRouter` di `main.tsx`; `<Routes>` hanya
dirender setelah gate login lolos:
```
/          → Landing
/profile   → ProfilePage         (PROFILE_ROUTE)
/ring-1    → RingFormPage (variant ring-1)
/ring-2    → RingFormPage (variant ring-2)
/ring-3    → RingFormPage (variant ring-3)
/se        → SeFormPage
/djg       → DjgFormPage
/gnm       → GnmFormPage
*          → Navigate to "/"
```
Saat `loading`/`loggedOut`, `<Routes>` tidak dirender (App ganti `<main>` dengan layar
"Memuat sesi..." atau `LoginPage`).

**Katalog worksheet (`src/lib/routes.ts`):**
```ts
export const PROFILE_ROUTE = '/profile'
export const WORKSHEETS = [
  { variant:'ring-1', label:'Ring 1',                 badge:'R1',  route:'/ring-1' },
  { variant:'ring-2', label:'Ring 2',                 badge:'R2',  route:'/ring-2' },
  { variant:'ring-3', label:'Ring 3',                 badge:'R3',  route:'/ring-3' },
  { variant:'se',     label:'Sealing Element',        badge:'SE',  route:'/se'     },
  { variant:'djg',    label:'Double Jacketed Gasket', badge:'DJG', route:'/djg'    },
  { variant:'gnm',    label:'Gasket Non Metal',       badge:'GNM', route:'/gnm'    },
]
```
Landing merender **6 kartu** `WORKSHEETS` + 1 kartu Profil.

**Struktur folder (`src/`):** `App.tsx` (auth state, route defs, jobDesc fetch) ·
`types.ts` · `constants/options.ts` (semua opsi dropdown) ·
`lib/{base,tokenStore,auth,http,api,permission,routes,notedHints}.ts` ·
`hooks/useDraft.ts` · `utils/time.ts` ·
`components/{FormCard,Field,NumberField,SelectField,ShiftSelector,TextAreaField,TimeTracker,ActionBar,Banners,PageHeader}.tsx` ·
`pages/{LoginPage,Landing,ProfilePage,RingFormPage,SeFormPage,DjgFormPage,GnmFormPage}.tsx`.

**Styling:** Tailwind v3 (PostCSS); font `sans` Segoe UI, `serif` Georgia (judul).
Background `#F9F9F9`. Komponen global di `src/index.css`: `.card`, `.input-field`,
`.btn-primary` (bg hitam), `.btn-danger` (bg `#D30000`).

### 4.2 Auth & Permission (entry)

**Token (`src/lib/tokenStore.ts`)** — localStorage: `jfi_entry_access_token`,
`jfi_entry_refresh_token`.

**Endpoint auth (`src/lib/auth.ts`):** `authFetch` (tanpa token: login/refresh),
`authedAuthFetch` (Bearer + auto-refresh via `authedFetch`). Parser `parseEnvelope`
mengharap `{ status, data }`; gagal → throw; tanpa `data` → `'Respons server tidak valid'`.

**`authedFetch` & single-flight refresh (`src/lib/http.ts`):**
```
UNAUTHORIZED_EVENT = 'jfi-entry:unauthorized'
1. token kosong → return null
2. fetch + Authorization Bearer
3. 401 → refreshOnce()  (single-flight: satu Promise di-share, module-level inFlightRefresh)
        → setAccessToken → retry
4. masih 401 → tokenStore.clear() + dispatchEvent('jfi-entry:unauthorized')
```
`App.tsx` memasang listener `jfi-entry:unauthorized` → `logout()`.

**State sesi (`App.tsx`):** `loading | loggedOut | loggedIn`; validasi mount via `getMe`
(sudah 1x refresh). `ENTRY_DENIED_MESSAGE = 'Akun ini tidak memiliki izin akses ke aplikasi pencatatan produksi.'`

**Permission (`src/lib/permission.ts`):**
```ts
export const ENTRY_PERMISSION = 'production:entry:access'
hasPermission(user, code) = user && (role_name==='ADMIN' || permissions.includes('*') || permissions.includes(code))
```
Dicek **dua kali** (login & boot). Gate client-side; server tetap penjaga sebenarnya.

**Job Description dinamis:** setelah `loggedIn`, `Promise.all(getJobDescOptions(area))`
untuk `['RING_1','RING_2','RING_3','SE']` → `jobDescByArea`. Gagal/kosong → fallback
konstanta statis. `buildJobDescOptions` selalu menaruh `NONE_OPTION` ("Tidak Ada Pilihan")
di opsi pertama.

### 4.3 Endpoint yang Dikonsumsi (entry, 12)

| # | Method | Path | Authed | Pemakai |
|---|---|---|---|---|
| 1 | POST | `/api/auth/user/login` | Tidak | LoginPage (via App) |
| 2 | POST | `/api/auth/user/now/refresh` | Tidak | auto-refresh 401 |
| 3 | GET | `/api/auth/user/now` | Ya | App (boot/login), ProfilePage |
| 4 | PATCH | `/api/auth/user/now` | Ya | ProfilePage |
| 5 | GET | `/api/cs/produksi/lhp/master-catalog?area=` | Ya | RingFormPage, SeFormPage |
| 6 | GET | `/api/cs/produksi/lhp/master/jobdesc-options?area=` | Ya | App (RING_1/2/3/SE) |
| 7 | POST | `/api/cs/produksi/ring-satu` | Ya | RingFormPage (ring-1) |
| 8 | POST | `/api/cs/produksi/ring-dua` | Ya | RingFormPage (ring-2) |
| 9 | POST | `/api/cs/produksi/ring-tiga` | Ya | RingFormPage (ring-3) |
| 10 | POST | `/api/cs/produksi/se` | Ya | SeFormPage |
| 11 | POST | `/api/cs/produksi/djg` | Ya | DjgFormPage |
| 12 | POST | `/api/cs/produksi/gnm` | Ya | GnmFormPage |

**`postData<T>(endpoint, payload)`** → `PostResult`:
```ts
{ ok:true, message } | { ok:false, error, details?, unauthorized? }
```
Error: throw → "Tidak dapat terhubung…"; null → "Sesi berakhir…" (unauthorized);
401 → unauthorized; 403 → "Akun Anda tidak berhak…"; 400+errors[] → details;
lainnya → "Gagal menyimpan (HTTP …)".

**`master-catalog`** → `{ area, machines:[{namaMc, sizes[]}] }`, dipakai untuk
autocomplete **Size** (`catalog.find(m=>m.namaMc===jobDescription)?.sizes`).
**`jobdesc-options`** → `{ data: string[] }` (distinct `jobdesc_norm`); DJG & GNM **tidak**
memakainya (job desc statis).

#### 4.3.1 BODY PAYLOAD per area

Konvensi: `timeStart`/`timeEnd` selalu `HH:MM` (`toHHMM`); `|| null` mengubah string kosong
jadi `null` — **tetapi** `NONE_OPTION` ("Tidak Ada Pilihan") adalah string non-kosong,
jadi **tetap dikirim** sebagai `"Tidak Ada Pilihan"` (bukan null); `shift` dikirim `number|null`;
angka aktivitas A–F dikirim apa adanya.

**Ring 1/2/3 → `POST /api/cs/produksi/ring-satu|ring-dua|ring-tiga` (`RingPayload`):**
`jobDescription`(wajib), `notedJobdesc`(wajib jika JD=NONE), `materialNoted`(wajib jika
product/material=NONE), `soNo`(wajib), `materialType`(wajib), `productName`(wajib),
`size`(wajib), `class`(wajib), `thickness`, `notedSizeOdId`(wajib jika thickness=NONE),
`timeStart`/`timeEnd`(wajib, HH:MM), `gantiOrderA`..`checkingF`(number|null),
`finishGoodFG`(number|null), `shift`(wajib), `timeNote`.

**SE → `POST /api/cs/produksi/se` (`SePayload`):** `soNo`(wajib), `jobDescription`(wajib),
`size`(wajib), `class`(wajib), `hoop`, `filler`, `innerRing`, `outerRing`, `thickness`,
`notedMaterial`(wajib jika salah satu material=NONE), `notedSizeOdId`, `notedJobdesc`(wajib
jika JD=NONE), `timeStart`/`timeEnd`(wajib), A–F, `finishGoodFG`, `shift`(wajib), `timeNote`.

**GNM → `POST /api/cs/produksi/gnm` (`GnmPayload`):** `soNo`(wajib), `jobDescription`(wajib),
`size`(wajib), `class`(wajib), `type1`, `type2`, `thickness`, `materialNoted`,
`notedJobdesc`(wajib jika JD=NONE), `notedSizeOdId`(wajib jika type1/type2/thickness=NONE),
`timeStart`/`timeEnd`(wajib), A–F, `finishGoodFG`, `shift`(wajib), `timeNote`.

**DJG → `POST /api/cs/produksi/djg` (`DjgPayload`):** `productName`(wajib), `soNo`(wajib),
`jobDescription`(wajib), `typeProduct`(wajib), `innerDiameter`, `outerDiameter`, `thickness`,
`timeStart`/`timeEnd`(wajib), `fg`(number|null), `rework`(number|null), `metal`, `filler`,
`notedJobdesc`(wajib jika JD=NONE), `notedSizeOdId`(wajib jika typeProduct/thickness=NONE),
`materialNoted`(wajib jika metal/filler=NONE), `timeNote`. **Tanpa `shift`**, tanpa A–F.

### 4.4 Layout, Komponen & Alur Operator

**Root `App` (loggedIn):** satu wrapper
`<main class="mx-auto min-h-[100dvh] w-full bg-[#F9F9F9] px-4 pb-8 pt-4 sm:px-6 lg:px-8"><Routes>…</Routes></main>`.
Tidak ada navbar global; tiap halaman punya header sendiri.

**Landing:** bar akun (nama + Keluar) · logo (`/assets/logo.png`) · badge "Work Sheet" ·
divider · `<nav>` 6 kartu `WORKSHEETS` + kartu "Profil Saya" → `PROFILE_ROUTE`.

**Komponen form (primitif):**

| Komponen | Peran | Detail |
|---|---|---|
| `FormCard` | Kartu seksi | `.card`, grid **2 kolom** (`grid-cols-2 gap-3`) |
| `Field` | Input teks (+autocomplete) | `label,value,onChange,required,error,hint,placeholder,fullWidth,readOnly,note,suggestions`; `fullWidth`→`col-span-2`; `suggestions`→combobox ARIA |
| `NumberField` | Angka ≥0 | `type=number inputMode=numeric min=0`, `font-mono text-right`; `''`→null, else `Math.max(0,Math.floor(Number(v)))`; opsional `unit` |
| `SelectField` | Dropdown | `<select>` dari `Option[]`; `required/error/hint/fullWidth/disabled` |
| `ShiftSelector` | Chip shift | baris tombol full-width; klik chip aktif → batal (`onChange('')`) |
| `TextAreaField` | Textarea | `rows=2`, `resize-y`, `fullWidth` |
| `TimeTracker` | Waktu start/stop | dua input `HH:MM` + tombol capture; stage `start`→**START**, `stop`→**STOP** (`.btn-danger`), `end`→disabled |
| `ActionBar` | Tombol aksi | **Back**(`/`) + **Save**(`onSave`, "Saving...") ; baris bawah **Clear** (`.btn-danger`) |
| `Banners` | Status | `SuccessBanner` (hijau), `ErrorBanner` (merah + details) |
| `PageHeader` | Header form | judul serif + subtitle default |

**Draft autosave (`hooks/useDraft.ts`):** `useDraft<T>(key, initial)` → `{state,update,reset}`;
init merge dari localStorage; persist hanya setelah interaksi pertama (`dirty` guard);
`reset()` hapus key. Storage key aktual:

| Halaman | storageKey |
|---|---|
| Ring 1/2/3 | `jfi.entry.ring1.v5` / `ring2.v5` / `ring3.v5` |
| SE | `jfi.entry.se.v4` |
| DJG | `jfi.entry.djg.v2` |
| GNM | `jfi.entry.gnm.v1` |

**Smart hints (`lib/notedHints.ts`):** `NONE_OPTION` memaksa field note pasangannya —
`ringNotedHints` (JD→notedJobdesc; product/material→materialNoted; thickness→notedSizeOdId),
`seNotedHints` (JD→notedJobdesc; hoop/filler/IR/OR/thickness→materialNoted),
`djgNotedHints` (JD→notedJobdesc; typeProduct/thickness→notedSizeOdId; metal/filler→materialNoted),
`gnmNotedHints` (JD→notedJobdesc; type1/type2/thickness→notedSizeOdId).

**Utilitas waktu (`utils/time.ts`):** `nowHHMM()`, `isValidTime(v)` (regex `[:.]`),
`toHHMM(v)`, `normalizeTimeInput(v)` (`0700`→`07:00`).

**Alur operator:**
```
LoginPage → login()+getMe() → cek production:entry:access
  gagal → notice ENTRY_DENIED_MESSAGE
  sukses → Landing (fetch jobdesc-options background)
    → pilih kartu worksheet → /ring-1|/se|/djg|/gnm
      → isi form (useDraft autosave; NONE_OPTION → hint + note wajib)
      → TimeTracker START→STOP
      → Save → validate() → postData()
          sukses → reset() + SuccessBanner
          gagal  → ErrorBanner (draft tetap)
      → Back (navigate '/') / Clear (confirm → reset)
401 → refresh 1x → gagal → event jfi-entry:unauthorized → logout → LoginPage
```

### 4.5 Daftar Halaman (entry)

| # | Halaman | Route | Endpoint utama | Endpoint master | Fitur |
|---|---|---|---|---|---|
| 1 | `LoginPage` | (layar login) | `POST /api/auth/user/login`, `GET /api/auth/user/now` | — | validasi lokal, notice amber, logo |
| 2 | `Landing` | `/` | — | — | bar akun, 6 kartu worksheet + Profil |
| 3 | `ProfilePage` | `/profile` | `PATCH /api/auth/user/now` | — | info akun (read-only), ubah nama, ganti sandi (≥8, konfirmasi), `onUserUpdated` |
| 4 | `RingFormPage` | `/ring-1`,`/ring-2`,`/ring-3` | `POST …/ring-satu|ring-dua|ring-tiga` | `master-catalog?area=RING_1|2|3`, `jobdesc-options?area=…` | varian ring; autocomplete Size; draft v5 |
| 5 | `SeFormPage` | `/se` | `POST …/se` | `master-catalog?area=SE`, `jobdesc-options?area=SE` | Material HOOP/FILLER/IR/OR; draft v4 |
| 6 | `DjgFormPage` | `/djg` | `POST …/djg` | — (JD statis `DJG_JOB_DESC`) | ID/OD/Type/Metal/Filler; **tanpa shift**; draft v2 |
| 7 | `GnmFormPage` | `/gnm` | `POST …/gnm` | — (JD statis `GNM_JOB_DESC`) | Type1/Type2/Thickness; draft v1 |

**Varian Ring:** ring-1 menaruh **Class lalu Size**; ring-2/3 menaruh **Size lalu Class**;
`Product` fullWidth hanya ring-1/2; di ring-3 `Material Noted` yang fullWidth.
Validasi Ring/SE/GNM: `soNo`,`size`,`class`,`shift`,`timeStart`,`timeEnd` wajib + note
kondisional. DJG: `productName`,`soNo`,`timeStart`,`timeEnd` + note kondisional.

---

## 5. Titik Gabung & Perbedaan Kunci

| Aspek | dashboard | entry | Keputusan gabung |
|---|---|---|---|
| Router | state `activeTab` | react-router | → **App Router**, tiap tab/route jadi segmen URL |
| Token key | `jfi_access_token` | `jfi_entry_access_token` | → **satu** key (atau cookie httpOnly) |
| Fetch layer | `client.ts` (`fetchJson`) + `auth.ts` (`authFetch`) | `http.ts` (`authedFetch`) + `auth.ts` | → **satu** `lib/http.ts` + `lib/auth.ts` |
| Refresh 401 | retry sekali + handler global | single-flight + event | → **satu** mekanisme (single-flight + callback store) |
| Envelope auth | unwrap `{ data }` | parse `{ status, data }` | → satu parser |
| Envelope cs | `{ data, pagination }` | `{ message }` / `{ data }` | → satu pemanggil generik |
| Permission gate | `dashboard:access`, `lhp:*`, `users:manage`, … | `production:entry:access` | → **gabung** semua kode di `lib/permission.ts` |
| Base path | `/dashboard/` | `/` | → `/dashboard/*` dan `/entry/*` |
| Font & warna | Plus Jakarta Sans, slate | Segoe UI/Georgia, `#F9F9F9`/zinc | → pertahankan per-area atau satukan token |
| Nama field | produksi camelCase; auth snake (`full_name`,`role_name`,`created_at`) | idem | → jaga mapping snake↔camel |

**Tabel `module` stats** (dashboard) vs **payload entry** memakai nama modul yang sama
(`RING_1`…`GNM` / `ring-satu`…`gnm`) — jaga konsistensi mapping.

**Login bersama:** setelah `getMe()`, arahkan:
- punya `dashboard:access` → `/dashboard`
- punya `production:entry:access` (tanpa dashboard) → `/entry`
- punya keduanya → default `/dashboard` (atau pilih per role).

---

## 6. Catatan Migrasi ke Next.js

### 6.1 Struktur route (App Router)

```
app/
├── login/page.tsx                     # login bersama (client)
├── (entry)/                           # area operator — dari production-entry
│   ├── layout.tsx                     # wrapper <main> sempit + gate sesi
│   ├── page.tsx                       # /entry  (Landing, katalog worksheet)
│   ├── profile/page.tsx
│   ├── ring-1/page.tsx  ring-2/…  ring-3/…  se/…  djg/…  gnm/…
├── (dashboard)/                       # area admin — dari dashboard
│   ├── layout.tsx                     # Sidebar + Header + main
│   ├── dashboard/page.tsx             # overview
│   ├── ring-1…3, djg, se, gnm/page.tsx
│   ├── lhp/page.tsx  lhp/normal/…  lhp/efisiensi/{machine,operator}/…
│   │                 lhp/rekap/{machine,operator}/…
│   ├── master/kode-lhp/page.tsx  master/mesin-alias/page.tsx
│   ├── users/page.tsx  roles/page.tsx
└── api/…                              # Route Handlers (opsional BFF)
```

### 6.2 Pemetaan halaman lama → route Next

**Entry (react-router → App Router):** `/`→`/entry`, `/profile`→`/entry/profile`,
`/ring-1..3`→`/entry/ring-1..3`, `/se`→`/entry/se`, `/djg`→`/entry/djg`,
`/gnm`→`/entry/gnm`, `*`→redirect `/entry`.

**Dashboard (tab → route):** lihat tabel §3.4; `setActiveTab('x')` → `router.push('/dashboard/…')`.

### 6.3 Client vs Server component

- **Client (`'use client'`):** semua halaman form entry + Landing/Profile/Login,
  seluruh view dashboard (tabel, chart, CRUD, modal), `DataTable`, `Dialog`,
  `Charts/*`, `useDraft`, `lib/http.ts`, `EditRecordModal`, `DetailModal`, `Sidebar`, `Header`.
- **Server:** `(dashboard)/layout.tsx` & `(entry)/layout.tsx` (kerangka + guard
  permission via `middleware.ts`/session), halaman pembungkus tipis.

### 6.4 Komponen reusable (pindah ke `components/` bersama)

`FormCard`, `Field`, `NumberField`, `SelectField`, `ShiftSelector`, `TextAreaField`,
`TimeTracker`, `ActionBar`, `Banners`, `PageHeader` (dari entry) — dan
`DataTable`, `MetricCard`, `ModuleHeader`, `DetailModal`, `EditRecordModal`, `Dialog`,
`Charts/*` (dari dashboard). Util murni jadi `lib/`: `time.ts`, `notedHints.ts`,
`permission.ts`, `options.ts`, `dateRange.ts`, `lhpPeriod.ts`, `areas.ts`,
`moduleFields.ts`, `moduleLabels.ts`, `roleHome.ts`, `excelExporter.ts`, `lhpExport.ts`,
`types/*`.

### 6.5 Hal yang harus dijaga (jangan regress)

1. **Envelope respons** per grup (auth `{status,data}`, cs flat) — Route Handler harus
   mengembalikan bentuk **sama** atau ubah pemanggil bersamaan.
2. **Nama field camelCase (produksi/LHP) vs snake_case (auth)** — jangan dicampur.
3. **`NONE_OPTION` = "Tidak Ada Pilihan"** selalu opsi pertama + note wajib (validasi & hint).
4. **`toHHMM`/`normalizeTimeInput`** dipertahankan (format `HH:MM` konsisten dgn backend).
5. **Draft persistence** (`useDraft`) + bump versi key saat bentuk draft berubah.
6. **Operator Name** dari akun (readOnly); **SO Number** diketik manual.
7. **Foreman scoping**: `foremanAreaOfRole` (stats `module`, area LHP, master); `FOREMAN_GNM`
   tidak ada → GNM management; foreman DJG diblokir dari efisiensi LHP.
8. **Auto-refresh 30s hanya untuk stats** — jangan ke tabel.
9. **Refresh 401 sekali + logout global** di semua jalur.
10. **Bypass `ADMIN`/`*`** konsisten di `hasPermission` **dan** guard server.
11. **Payload material/thickness** harus identik dengan nilai yang dipakai form
    Ring/SE lama (lihat `options.ts`).
12. **TypeScript ketat**: dashboard `verbatimModuleSyntax`+`noUnused*`+`erasableSyntaxOnly`;
    entry `verbatimModuleSyntax` — pertahankan bila memindahkan kode apa adanya.
13. **`base: '/dashboard/'`** (Vite) → Next `basePath` atau ubah ke root + sesuaikan tautan.
14. **Excel (SheetJS) & Chart.js** client-only (butuh DOM/unduhan).

### 6.6 Catatan drift (dari repo lama)

- Entry: README/AGENTS menyebut "five worksheets"/storageKey v4/v3/`useClock.ts`/Tailwind v4 —
  kode aktual: **enam** worksheet, key `v5/v4/v2/v1`, tanpa `useClock`, Tailwind **v3**.
- Permission code entry aktual: **`production:entry:access`** (bukan `production:entry:create`).

---

## 7. Ringkasan

- **Dua frontend → satu Next.js, dua area:** `/dashboard/*` (admin) dan `/entry/*` (operator),
  plus `/login` bersama.
- **Dashboard:** 12 view → **17 tab**, **46 endpoint**, routing state `activeTab`,
  Sidebar berkategori + permission gate, Chart.js + SheetJS.
- **Entry website:** **7 halaman**, **9 route**, **12 endpoint**, react-router,
  form per area + draft autosave (`useDraft`) + TimeTracker.
- **Fondasi sama:** React 19 + Vite + TS + Tailwind v3, JWT localStorage + auto-refresh,
  permission code dengan bypass ADMIN/`*`, envelope API (auth `{status,data}` / cs flat).
- **Yang harus digabung:** router → App Router; token key → satu/cookie; fetch layer →
  satu `lib/http.ts`; refresh 401 → satu mekanisme; permission → satu `lib/permission.ts`.
- Detail per app: [`dashboard.md`](dashboard.md),
  [`production-entry-website.md`](production-entry-website.md).
