# Frontend `dashboard` — Referensi Migrasi ke Next.js

> **Sumber kebenaran** untuk menulis ulang dashboard admin JFI sebagai bagian dari
> satu aplikasi Next.js. Dokumen ini mendeskripsikan aplikasi **apa adanya**
> (React 19 + Vite SPA) — stack, arsitektur, seluruh endpoint yang dikonsumsi,
> layout/navigasi, dan setiap halaman/view — lalu menutup dengan catatan migrasi.
>
> - **Repo sumber**: `dashboard/` (submodule `FaiqSr/JFI-dashboard-vite`, branch `master`)
> - **Peran**: web admin analitik & monitoring produksi untuk **management + foreman**
>   (bukan entry operator — itu `production-entry-website`).
> - **Backend yang dikonsumsi**: `csServices` (`/api/cs/produksi/*`) + `auth-backend`
>   (`/api/auth/*`), keduanya di belakang nginx pada satu origin.
> - **Bahasa UI**: seluruh teks user-facing Bahasa Indonesia.
> - **Catatan versi**: `package.json` = `1.1.0`; `DESIGN.md` = v2.0.

---

## Daftar Isi

1. [Ringkasan Eksekutif](#1-ringkasan-eksekutif)
2. [Stack & Arsitektur](#2-stack--arsitektur)
   - [2.1 Dependensi](#21-dependensi)
   - [2.2 Struktur folder](#22-struktur-folder)
   - [2.3 Build, dev server, env](#23-build-dev-server-env)
   - [2.4 Routing (state `activeTab`, BUKAN react-router)](#24-routing-state-activetab-bukan-react-router)
   - [2.5 Autentikasi: token, refresh, handler 401](#25-autentikasi-token-refresh-handler-401)
   - [2.6 Otorisasi: permission code & helper](#26-otorisasi-permission-code--helper)
   - [2.7 Styling & tema](#27-styling--tema)
3. [Daftar Endpoint yang Dikonsumsi](#3-daftar-endpoint-yang-dikonsumsi)
   - [3.1 Auth (`src/api/auth.ts`)](#31-auth-srcapiauthts)
   - [3.2 Produksi / Dashboard (`src/api/client.ts`)](#32-produksi--dashboard-srcapiclientts)
   - [3.3 LHP (`src/api/lhp.ts`)](#33-lhp-srcapilphts)
   - [3.4 LHP Master (`src/api/lhpMaster.ts`)](#34-lhp-master-srcapilpmasterts)
   - [3.5 Peta endpoint → pemanggil](#35-peta-endpoint--pemanggil)
4. [Layout & Navigasi](#4-layout--navigasi)
   - [4.1 Struktur `App.tsx`](#41-struktur-apptsx)
   - [4.2 Sidebar](#42-sidebar)
   - [4.3 Header](#43-header)
   - [4.4 Main content area](#44-main-content-area)
   - [4.5 Modal & dialog](#45-modal--dialog)
   - [4.6 Daftar tab + permission](#46-daftar-tab--permission)
5. [Daftar Halaman / View](#5-daftar-halaman--view)
6. [Catatan Migrasi ke Next.js](#6-catatan-migrasi-ke-nextjs)
7. [Ringkasan](#7-ringkasan)

---

## 1. Ringkasan Eksekutif

`dashboard` adalah **Single Page Application (SPA) frontend-only** yang memberi tim
produksi & manajemen JFI tampilan real-time atas lembar kerja pabrik. Ia
mengagregasi data yang direkam oleh entry operator ke dalam KPI,
chart, tabel yang bisa dicari, dan laporan Excel — semuanya di balik gerbang login
dengan akses berbasis permission.

Poin arsitektur paling penting untuk migrasi:

| Aspek | Kenyataan di kode |
|---|---|
| **Routing** | **Tidak ada router.** Navigasi = state `activeTab` (`TabId`) di `src/App.tsx`. 17 nilai tab. |
| **Auth** | JWT access + refresh di `localStorage`; refresh otomatis sekali saat 401; handler 401 memaksa logout. |
| **Data fetching** | `fetch` manual di `src/api/*`; **stats** auto-refresh tiap 30 detik, view lain fetch saat mount. |
| **Otorisasi** | Berbasis **permission code** (bukan role), dengan bypass `ADMIN` / `*`. |
| **Home context** | `roleHome` memilih `ManagementHome` (lintas lini) vs `ForemanHome` (per-area). |
| **Dua namespace API** | `/api/cs/produksi/*` (csServices) dan `/api/auth/*` (auth-backend). |
| **Envelope respons** | Bervariasi: `{ data }` (stats/auth), `{ data, pagination }` (list), `{ data, summary, pagination }` (LHP). |
| **Styling** | Tailwind CSS v3 + kelas komponen bersama di `src/styles/index.css`. Palet monokrom slate. |
| **Env** | `VITE_API_BASE_URL` (build-time; fallback `https://localhost/`). |

---

## 2. Stack & Arsitektur

### 2.1 Dependensi

Dari `package.json` (`name: dashboard`, `version: 1.1.0`, `type: module`):

**Runtime dependencies**

| Paket | Versi | Fungsi |
|---|---|---|
| `react` | `^19.2.8` | UI library (React 19). |
| `react-dom` | `^19.2.8` | Renderer DOM. |
| `chart.js` | `^4.5.1` | Engine chart. |
| `react-chartjs-2` | `^5.3.1` | Binding React untuk Chart.js (`Doughnut`, `Bar`). |
| `lucide-react` | `^1.33.0` | Ikon (semua ikon UI dari sini). |
| `xlsx` | `^0.18.5` | SheetJS — ekspor Excel. |

**Dev dependencies**

| Paket | Versi | Fungsi |
|---|---|---|
| `vite` | `^8.2.0` | Build tool & dev server. |
| `@vitejs/plugin-react` | `^6.0.4` | Plugin React (Fast Refresh). |
| `typescript` | `~6.0.2` | TypeScript. |
| `tailwindcss` | `^3.4.17` | Tailwind CSS **v3** (via PostCSS). |
| `postcss` | `^8.5.6` | PostCSS. |
| `autoprefixer` | `^10.4.21` | Autoprefixer. |
| `oxlint` | `^1.75.0` | Linter (`.oxlintrc.json`). |
| `@types/react`, `@types/react-dom`, `@types/node` | — | Type definitions. |

> **Tidak ada** react-router, redux/zustand, react-query, axios, atau CSS module.
> Semua fetching & state adalah `fetch` + `useState`/`useEffect` manual.

### 2.2 Struktur folder

```
dashboard/
├── index.html                     # HTML shell (title "JFI - Dashboard Analitik Produksi & Laporan")
├── package.json                   # scripts + deps
├── vite.config.ts                 # plugin react, server.port 5173, base '/dashboard/'
├── tailwind.config.js             # font Plus Jakarta Sans, shadow, animasi
├── postcss.config.js              # tailwindcss + autoprefixer
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── .oxlintrc.json
├── Dockerfile                     # multi-stage: build → nginx:alpine, port 5173
├── default.conf                   # nginx SPA fallback (dipakai Dockerfile)
├── .env / .env.example            # VITE_API_BASE_URL
├── README.md / DESIGN.md / AGENTS.md
├── public/
│   └── favicon.svg
└── src/
    ├── main.tsx                   # entry: createRoot + <App/> (StrictMode)
    ├── App.tsx                    # root: auth state, activeTab, data fetching, modal
    ├── tabs.ts                    # TabId union + TAB_TITLES
    ├── api/
    │   ├── base.ts                # API_BASE_URL (VITE_API_BASE_URL || https://localhost/)
    │   ├── client.ts              # fetchJson + objek `api` (produksi/dashboard CRUD)
    │   ├── auth.ts                # authFetch + seluruh endpoint /api/auth/*
    │   ├── lhp.ts                 # getLhp / getLhpForExport / getLhpEfficiency
    │   └── lhpMaster.ts           # listKodeLhp/…, listMesinAlias/…, options
    ├── auth/
    │   ├── token.ts               # tokenStore (localStorage access+refresh)
    │   └── permission.ts          # *_PERMISSION consts + hasPermission()
    ├── components/
    │   ├── Charts/
    │   │   ├── ModuleDistributionChart.tsx    # Doughnut distribusi modul
    │   │   ├── NonProductiveBreakdownChart.tsx# Bar horizontal A–F
    │   │   └── TopOperatorsChart.tsx          # Bar 2 dataset (jobs vs FG)
    │   ├── DataTable.tsx          # tabel shared: search, sort, paginasi, export
    │   ├── DetailModal.tsx        # modal detail record (read-only, 4 seksi)
    │   ├── Dialog.tsx             # confirmDialog/alertDialog/promptDialog imperatif
    │   ├── EditRecordModal.tsx    # form edit record produksi (per-modul fields)
    │   ├── Header.tsx             # header sticky + tombol hamburger
    │   ├── MetricCard.tsx         # kartu KPI
    │   ├── ModuleHeader.tsx       # judul modul (ikon + title + deskripsi)
    │   └── Sidebar.tsx            # navigasi berkategori (off-canvas < lg)
    ├── types/
    │   ├── index.ts               # DashboardStats + 6 tipe record produksi + Paginated
    │   ├── lhp.ts                 # LhpArea, LhpRow, LhpSummary, respons LHP
    │   ├── lhpEfficiency.ts       # EfficiencyEntity/View/Metrics/Row/Response
    │   └── lhpMaster.ts           # KodeLhp*, MesinAlias*, Paginated
    ├── utils/
    │   ├── areas.ts               # ProductionArea, AREA_LABELS, foremanAreaOfRole
    │   ├── dateRange.ts           # DateRange, presets, validasi
    │   ├── excelExporter.ts       # exportModuleTableToExcel / exportRowsToExcel
    │   ├── lhpExport.ts           # kolom LHP + exportLhpToExcel
    │   ├── lhpPeriod.ts           # currentLhpMonth / lhpMonthRange
    │   ├── moduleFields.ts        # metadata field edit per modul + toPayload
    │   ├── moduleLabels.ts        # label singkat modul (untuk Overview)
    │   └── roleHome.ts            # homeContextFor() → HomeContext
    ├── views/
    │   ├── LoginView.tsx          # gerbang login
    │   ├── OverviewView.tsx       # dashboard: filter periode + KPI + chart
    │   ├── ProductionModuleView.tsx # shell generik 6 modul produksi
    │   ├── LhpReportsView.tsx     # menu pemilih laporan LHP
    │   ├── LhpView.tsx            # LHP Normal
    │   ├── LhpEfficiencyView.tsx  # efisiensi mesin/operator (entities/daily/recap)
    │   ├── MasterKodeLhpView.tsx  # master KODE (CRUD)
    │   ├── MasterMesinAliasView.tsx # master mesin-alias/job desc (CRUD)
    │   ├── UsersView.tsx          # manajemen pengguna (+ overrides)
    │   ├── RolesView.tsx          # role & hak akses (CRUD)
    │   └── home/
    │       ├── ManagementHome.tsx # panel home management
    │       └── ForemanHome.tsx    # panel home foreman (per-area)
    └── styles/
        └── index.css              # @tailwind + :root tokens + kelas komponen
```

### 2.3 Build, dev server, env

**Scripts (`package.json`)**

```bash
npm run dev        # vite  → dev server di http://localhost:5173/dashboard/
npm run build      # tsc -b && vite build  → dist/
npm run lint       # oxlint
npm run preview    # serve hasil build
```

**`vite.config.ts`**

```ts
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  base: '/dashboard/',
})
```

- `base: '/dashboard/'` → aplikasi disajikan di sub-path `/dashboard/` (nginx di produksi).
- Dev server di port **5173**.

**TypeScript (`tsconfig.app.json`)** — ketat; build gagal kalau tidak lulus:
- `verbatimModuleSyntax` → import tipe **wajib** `import type`.
- `noUnusedLocals` / `noUnusedParameters` → tidak boleh ada variabel/parameter tak terpakai.
- `erasableSyntaxOnly` → **tidak boleh** `enum`, `namespace`, atau parameter properties.
- `noFallthroughCasesInSwitch`, target `es2023`, `jsx: react-jsx`, `moduleResolution: bundler`.

**Environment**

- `VITE_API_BASE_URL` di `.env` / `.env.example` (nilai saat ini: `https://jfi.faiqsr.my.id/`).
- **Build-time**, bukan runtime: Vite meng-inline nilai ke bundle. Mengubah `.env`
  butuh **rebuild**, bukan sekadar restart dev server. Docker:
  `--build-arg VITE_API_BASE_URL=...`.
- Fallback bila kosong (`src/api/base.ts`):
  ```ts
  export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost/';
  ```

**Docker (`Dockerfile`)** — multi-stage:
1. `node:20-alpine3.23` builder: `npm ci --include=dev`, set `ARG/ENV VITE_API_BASE_URL`,
   `npm run build`.
2. `nginx:alpine` runtime: salin `dist/` → `/usr/share/nginx/html`, salin `default.conf`,
   `EXPOSE 5173`. SPA fallback `index.html`; `/assets/*` immutable + 404.

**Verifikasi**: tidak ada test suite. Verifikasi = `npm run lint && npx tsc -b`
(lint punya ~10 warning `react(set-state-in-effect)` yang sudah ada sebelumnya, 0 error).

### 2.4 Routing (state `activeTab`, BUKAN react-router)

Aplikasi **tidak memakai router**. Seluruh navigasi dikendalikan oleh:

```ts
// src/App.tsx
const [activeTab, setActiveTab] = useState<TabId>('overview');
```

`TabId` didefinisikan di `src/tabs.ts` sebagai union string (17 nilai) dan
`TAB_TITLES: Record<TabId, string>` memetakan tab → judul header:

```ts
export type TabId =
  | "overview" | "ring1" | "ring2" | "ring3" | "djg" | "se" | "gnm"
  | "lhp" | "lhp-normal" | "lhp-eff-mesin" | "lhp-eff-operator"
  | "lhp-rekap-mesin" | "lhp-rekap-operator"
  | "master-kode-lhp" | "master-mesin-alias"
  | "users" | "roles";

export const TAB_TITLES: Record<TabId, string> = {
  overview: "Dashboard",
  ring1: "Ring 1", ring2: "Ring 2", ring3: "Ring 3",
  djg: "Double Jacket Gasket", se: "Sealing Element", gnm: "Gasket Non Metal",
  lhp: "Laporan LHP",
  "lhp-normal": "LHP Normal",
  "lhp-eff-mesin": "Efisiensi Mesin",
  "lhp-eff-operator": "Efisiensi Operator",
  "lhp-rekap-mesin": "Rekap Efisiensi Mesin",
  "lhp-rekap-operator": "Rekap Efisiensi Operator",
  "master-kode-lhp": "Tabel Effisien",
  "master-mesin-alias": "Tabel Job Desc",
  users: "User Management",
  roles: "Role & Hak Akses",
};
```

Mekanika:
- `handleSelectTab(tab)` → `setActiveTab(tab)` + tutup drawer sidebar (`setSidebarOpen(false)`).
- Konten `<main>` di-`switch` lewat rangkaian `{activeTab === '…' && <View/>}`.
- Judul header = `activeTab === 'overview' ? home.title : TAB_TITLES[activeTab]`.
- Navigasi programatik antar-tab dipakai (mis. kartu "Sebaran per Modul" di Overview
  memanggil `onSelectTab('lhp')`; `LhpReportsView` mengalihkan ke tab laporan).
- Dua guard efek memaksa kembali ke `overview` bila tab tak diizinkan:
  ```ts
  if (!canAccessLhp && activeTab.startsWith('lhp')) setActiveTab('overview');
  if (!canAccessMaster && activeTab.startsWith('master')) setActiveTab('overview');
  ```

**Tidak ada URL/route** — semua state di memori; refresh browser mengembalikan ke `overview`.

### 2.5 Autentikasi: token, refresh, handler 401

**Penyimpanan token (`src/auth/token.ts`)** — `localStorage`:

```ts
const ACCESS_KEY = 'jfi_access_token';
const REFRESH_KEY = 'jfi_refresh_token';

export const tokenStore = {
  getAccessToken: () => localStorage.getItem(ACCESS_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_KEY),
  setTokens: (accessToken, refreshToken) => { /* set keduanya */ },
  setAccessToken: (accessToken) => { /* hanya access */ },
  clear: () => { /* hapus keduanya */ },
};
```

**State auth (`src/App.tsx`)** — tiga status:

```ts
type AuthState =
  | { status: 'loading';   user: null }
  | { status: 'loggedOut'; user: null }
  | { status: 'loggedIn';  user: AuthUser };
```

State awal: `loading` bila ada access token tersimpan, else `loggedOut`.

**Alur login** (`handleLogin`):
1. `login(username, password)` → `{ accessToken, refreshToken }`.
2. `tokenStore.setTokens(...)`.
3. `getMe()` → `AuthUser`.
4. **Gate**: bila `!hasPermission(user, 'dashboard:access')` → `tokenStore.clear()`
   lalu throw `"Akun ini tidak memiliki izin akses ke dashboard."` (tidak meninggalkan sesi).
5. `setAuth({ status: 'loggedIn', user })` + `setActiveTab('overview')`.

**Validasi sesi saat mount** (`useEffect`):
- Jika tidak ada access token → berhenti.
- `getMe()`; bila gagal → `tryRefresh()` (pakai refresh token) lalu `getMe()` lagi.
- Gagal semuanya → `tokenStore.clear()` + `loggedOut`.
- Jika `getMe` sukses tapi user tanpa `dashboard:access` → clear + `loggedOut`.

**Refresh on 401 (dua jalur)**:

1. **`src/api/client.ts` → `fetchJson`** (dipakai `api.*`, `lhp.ts`, `lhpMaster.ts`):
   ```ts
   const res = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
   if (res.status === 401 && !retried && tokenStore.getRefreshToken()) {
     const refreshed = await refreshAccess();          // refresh(refreshToken) → setAccessToken
     if (refreshed) return fetchJson<T>(endpoint, options, true);  // retry SEKALI
     tokenStore.clear();
     onUnauthorized();                                  // handler global
     throw new Error('Sesi berakhir, silakan masuk kembali');
   }
   ```
   - Header `Authorization: Bearer <accessToken>` ditambahkan bila ada token.
   - `onUnauthorized` di-set oleh `App` via `setUnauthorizedHandler(() => setAuth({ loggedOut }))`
     → memaksa logout dari mana pun saat 401 tak terpulihkan.

2. **`src/api/auth.ts` → `authFetch` / `authFetchPaginated`**: **tidak** melakukan
   refresh/retry. Endpoint `getMe`, `listUsers`, `listRoles`, dst. membaca token
   langsung dari `localStorage.getItem('jfi_access_token')` dan mengirim
   `Authorization: Bearer <token>`. `login` dan `refresh` **tanpa** header Authorization.
   Jika 401, `authFetch` melempar `ApiError(401, message)`; pemulihan dilakukan di
   pemanggil (mis. `App` `validateSession`/`tryRefresh`, atau `fetchJson` untuk jalur client).

**Logout**: `tokenStore.clear()` + `setAuth({ status: 'loggedOut' })`.

**`ApiError`** (khusus `auth.ts`): `class ApiError extends Error { status: number }`.
Galat koneksi → `ApiError(0, 'Tidak dapat terhubung ke server. Cek koneksi.')`.

### 2.6 Otorisasi: permission code & helper

`src/auth/permission.ts`:

```ts
export const DASHBOARD_PERMISSION       = "dashboard:access";
export const LHP_READ_PERMISSION        = "lhp:read";
export const USERS_MANAGE_PERMISSION    = "users:manage";
export const ROLES_MANAGE_PERMISSION    = "roles:manage";
export const LHP_MASTER_READ_PERMISSION = "lhp:master:read";
export const LHP_MASTER_MANAGE_PERMISSION = "lhp:master:manage";
export const PRODUCTION_DELETE_PERMISSION = "production:entry:delete";
export const PRODUCTION_UPDATE_PERMISSION = "production:entry:update";

export function hasPermission(user, code): boolean {
  if (!user) return false;
  if (user.role_name === "ADMIN") return true;   // bypass ADMIN
  const permissions = user.permissions;
  if (!permissions) return false;
  if (permissions.includes("*")) return true;    // bypass wildcard
  return permissions.includes(code);
}
```

Semantik: **berbasis kode permission**, bukan nama role. `ADMIN` atau `'*'` = akses
penuh. `AuthUser` membawa `role_id`, `role_name`, dan `permissions: string[]`.

Turunan flag di `App.tsx`:

| Flag | Syarat | Dipakai untuk |
|---|---|---|
| `canAccessDashboard` | `dashboard:access` | Gate login & sesi (seluruh app). |
| `canAccessLhp` | `lhp:read` | Tab `lhp*` + kategori "Laporan" di sidebar. |
| `canAccessMaster` | `lhp:master:read` | Tab `master-*` + kategori "Master Data". |
| `canManageUsers` (`isAdmin`) | `users:manage` | Tab `users` + item Settings. |
| `canManageRoles` | `roles:manage` | Tab `roles` + item Settings. |
| `canDelete` | `production:entry:delete` | Tombol Hapus di tabel produksi. |
| `canUpdate` | `production:entry:update` | Tombol Edit di tabel produksi. |
| `canManageMaster` | `lhp:master:manage` | Tombol Tambah/Edit/Hapus di master. |

> Tab **overview + 6 modul produksi** tidak digate di luar `dashboard:access`.
> Foreman scoping (per-area) adalah pembatas **data**, bukan permission.

### 2.7 Styling & tema

- **Tailwind CSS v3** via PostCSS (`postcss.config.js` → `tailwindcss`, `autoprefixer`).
  `src/styles/index.css` memakai direktif v3 `@tailwind base/components/utilities`.
  **Tidak ada** plugin `@tailwindcss/vite` dan tidak ada blok `@theme`.
- Font tunggal **Plus Jakarta Sans** (400–900) di-import dari Google Fonts dan
  di-set di `tailwind.config.js` (`theme.extend.fontFamily.sans`).
- **Palet monokrom slate** (skala 1:1 dengan Tailwind `slate-*`):
  `slate-50 #F8FAFC … slate-900 #0F172A`. Warna terisi (chroma) hanya untuk
  semantik: emerald (positif), red (error/danger), amber (warning).
- `tailwind.config.js` juga mendefinisikan `boxShadow` (`card`, `lifted`, `pop`),
  easing `out-soft` (`cubic-bezier(0.16,1,0.3,1)`), dan animasi
  `fade-in` / `rise` / `scale-in`.
- **Kelas komponen bersama** (`@layer components` di `src/styles/index.css`):
  - `.card-panel` — panel putih (radius 10px, border slate-200, shadow-card).
  - `.btn` + varian `.btn-primary` (slate-900 solid) / `.btn-secondary` (outline) /
    `.btn-soft` (slate-100) / `.btn-danger` (red-50 + ring) + ukuran
    `.btn-compact` (h-8) / `.btn-default` (h-9) / `.btn-primary-size` (h-10).
  - `.control` / `.control-label` / `.control-input` — pill filter tanggal/cari.
  - `.eyebrow` — micro-label uppercase.
  - `.field` / `.field-label` / `.field-input` — primitif form.
  - `.table-header` / `.table-cell` — primitif tabel.
- Prinsip: layout/state = utility di markup, **bukan inline `style`** (pengecualian:
  wrapper tinggi Chart.js). Tidak ada dark mode.
- Token & konvensi lengkap ada di `DESIGN.md` (v2.0).

---

## 3. Daftar Endpoint yang Dikonsumsi

Ada **46 definisi endpoint** yang dikelompokkan dalam 4 modul API. Semua URL di bawah
adalah **path lengkap** (relatif terhadap `API_BASE_URL`); `fetchJson`/`authFetch`
menempelkan `API_BASE_URL` di depan.

Konvensi umum:
- `buildQuery(params)` (didefinisikan ulang di tiap modul) membuang nilai falsy/`undefined`,
  lalu menyusun `?key=value&…`. Bila kosong → tanpa `?`.
- Produksi: `page` default `1`, `pageSize` default `15` (list) — dipanggil eksplisit oleh `DataTable`.
- `timeStart`/`timeEnd` adalah **string tampilan** (`HH.MM`/`HH:MM`), tidak pernah di-parse.

### 3.1 Auth (`src/api/auth.ts`)

Base: `/api/auth/*` (auth-backend). `authFetch` me-*unwrap* envelope `{ data: T }`
menjadi `T`; `authFetchPaginated` mempertahankan `{ data, pagination }`.
Semua endpoint kecuali `login` & `refresh` mengirim header `Authorization: Bearer <accessToken>`.

| # | Method | URL | Query | Body | Respons yang dipakai | Dipanggil oleh |
|---|---|---|---|---|---|---|
| 1 | POST | `/api/auth/user/login` | — | `{ username, password }` | `{ accessToken, refreshToken }` | `App.handleLogin` |
| 2 | POST | `/api/auth/user/now/refresh` | — | `{ refreshToken }` | `{ accessToken }` | `App.tryRefresh`, `client.refreshAccess` |
| 3 | GET | `/api/auth/user/now` | — | — | `AuthUser` | `App.validateSession`, `App.handleLogin` |
| 4 | GET | `/api/auth/user` | `page`, `pageSize`, `search` | — | `{ rows: AuthUser[], total }` (dari `{ data, pagination }`) | `UsersView.serverFetcher` |
| 5 | GET | `/api/auth/role` | `page`, `pageSize`, `search` | — | `{ rows: Role[], total }` | `UsersView.loadRoles`, `UsersView.openOverrides`, `RolesView.serverFetcher` |
| 6 | POST | `/api/auth/role` | — | `{ name, description }` | `Role` | `RolesView.handleSaveRole` |
| 7 | PATCH | `/api/auth/role?id=<id>` | `id` | `{ name?, description? }` | `Role` | `RolesView.handleSaveRole` |
| 8 | DELETE | `/api/auth/role?id=<id>` | `id` | — | — (void) | `RolesView.handleDeleteRole` |
| 9 | GET | `/api/auth/permission` | — | — | `Permission[]` | `RolesView.loadAll`, `UsersView.openOverrides` |
| 10 | PUT | `/api/auth/permission/role?id=<id>` | `id` | `{ permissions: string[] }` | `{ role_id, permissions }` | `RolesView.handleSavePermissions` |
| 11 | GET | `/api/auth/user/permission-overrides?user_id=<id>` | `user_id` | — | `{ user_id, overrides: UserOverride[] }` | `UsersView.openOverrides` |
| 12 | PUT | `/api/auth/user/permission-overrides?user_id=<id>` | `user_id` | `{ overrides: UserOverride[] }` | `{ user_id, overrides }` | `UsersView.handleSaveOverrides` |
| 13 | PATCH | `/api/auth/user?id=<id>` | `id` | `{ username?, full_name?, password?, role_id? }` | `AuthUser` | `UsersView.handleRoleChange`, `UsersView.handleResetPassword` |
| 14 | DELETE | `/api/auth/user?id=<id>` | `id` | — | — (void) | `UsersView.handleDelete` |
| 15 | POST | `/api/auth/user` | — | `{ username, password, full_name, role_id }` | `AuthUser` | `UsersView.handleCreate` |

**Tipe pendukung** (di `auth.ts`): `AuthUser { id, username, full_name, role_id, role_name,
permissions[], created_at?, updated_at? }`; `Role { id, name, description?, permissions?,
created_at?, updated_at? }`; `Permission { id, code, description, … }`;
`UserOverride { code, effect: 'ALLOW'|'DENY' }`; `OverrideEffect = 'ALLOW'|'DENY'`.

### 3.2 Produksi / Dashboard (`src/api/client.ts`)

Base: `/api/cs/produksi/*` (csServices). Objek `api` mengekspor 19 fungsi.
`fetchJson` menangani 401→refresh→retry. List respons = `Paginated<T>` = `{ data: T[],
pagination: { page, pageSize, total, totalPages } }`.

| # | Method | URL | Query | Body | Respons yang dipakai | Dipanggil oleh |
|---|---|---|---|---|---|---|
| 16 | GET | `/api/cs/produksi/dashboard/stats` | `dateFrom`, `dateTo`, `module` | — | `{ data: DashboardStats }` → dipetakan `topOperators` (`totalJobs`/`total_jobs` → `totalJobs`, `totalFg`/`total_fg` → `totalFg`) | `App.fetchData` |
| 17 | GET | `/api/cs/produksi/ring-satu` | `search`, `dateFrom`, `dateTo`, `page`, `pageSize` | — | `Paginated<RingSatuRecord>` | `ProductionModuleView` (tab ring1) |
| 18 | GET | `/api/cs/produksi/ring-dua` | idem | — | `Paginated<RingDuaRecord>` | tab ring2 |
| 19 | GET | `/api/cs/produksi/ring-tiga` | idem | — | `Paginated<RingTigaRecord>` | tab ring3 |
| 20 | GET | `/api/cs/produksi/djg` | idem | — | `Paginated<DjgRecord>` | tab djg |
| 21 | GET | `/api/cs/produksi/se` | idem | — | `Paginated<SeRecord>` | tab se |
| 22 | GET | `/api/cs/produksi/gnm` | idem | — | `Paginated<GnmRecord>` | tab gnm |
| 23 | DELETE | `/api/cs/produksi/ring-satu/<id>` | — | — | void | `DataTable` (via `onDelete` ring1) |
| 24 | DELETE | `/api/cs/produksi/ring-dua/<id>` | — | — | void | ring2 |
| 25 | DELETE | `/api/cs/produksi/ring-tiga/<id>` | — | — | void | ring3 |
| 26 | DELETE | `/api/cs/produksi/djg/<id>` | — | — | void | djg |
| 27 | DELETE | `/api/cs/produksi/se/<id>` | — | — | void | se |
| 28 | DELETE | `/api/cs/produksi/gnm/<id>` | — | — | void | gnm |
| 29 | PUT | `/api/cs/produksi/ring-satu/<id>` | — | payload produksi (lihat §5.2) | void | `EditRecordModal` via `App.handleSaveEdit` (ring1) |
| 30 | PUT | `/api/cs/produksi/ring-dua/<id>` | — | idem | void | ring2 |
| 31 | PUT | `/api/cs/produksi/ring-tiga/<id>` | — | idem | void | ring3 |
| 32 | PUT | `/api/cs/produksi/djg/<id>` | — | payload DJG | void | djg |
| 33 | PUT | `/api/cs/produksi/se/<id>` | — | payload SE | void | se |
| 34 | PUT | `/api/cs/produksi/gnm/<id>` | — | payload GNM | void | gnm |

> **Catatan `module` di stats**: hanya diisi saat user adalah **foreman** —
> `module = home.area` (`RING_1`|`RING_2`|`RING_3`|`SE`|`DJG`|`GNM`); jika bukan
> foreman → `undefined` (tak dikirim). Ini yang membuat `ForemanHome` ter-scope area.

**Payload PUT (dibentuk `toPayload(module, edits)` dari `utils/moduleFields.ts`)** —
hanya field berikut yang dikirim (id/createdAt/operator di-drop):

- **Ring 1/2/3** (`RING_KEYS`): `jobDescription, notedJobdesc, materialNoted, soNo,
  materialType, productName, size, class, thickness, notedSizeOdId, timeStart, timeEnd,
  gantiOrderA, repairB, materialTungguC, operatorD, maintenanceE, checkingF, finishGoodFG,
  reject, shift, timeNote`.
- **SE** (`SE_KEYS`): `soNo, jobDescription, size, class, hoop, filler, innerRing,
  outerRing, thickness, notedMaterial, notedSizeOdId, notedJobdesc, timeStart, timeEnd,
  gantiOrderA, repairB, materialTungguC, operatorD, maintenanceE, checkingF, finishGoodFG,
  reject, shift, timeNote`.
- **DJG** (`DJG_KEYS`): `productName, soNo, jobDescription, typeProduct, innerDiameter,
  outerDiameter, thickness, timeStart, timeEnd, fg, metal, filler, notedJobdesc,
  notedSizeOdId, materialNoted, timeNote`.
- **GNM** (`GNM_KEYS`): `soNo, jobDescription, size, class, type1, type2, thickness,
  materialNoted, notedJobdesc, notedSizeOdId, timeStart, timeEnd, gantiOrderA, repairB,
  materialTungguC, operatorD, maintenanceE, checkingF, finishGoodFG, reject, shift, timeNote`.

### 3.3 LHP (`src/api/lhp.ts`)

Base: `/api/cs/produksi/lhp*` (csServices). Respons = payload polos **tanpa** wrapper
`status`. Memakai `fetchJson` (401→refresh→retry).

| # | Method | URL | Query | Body | Respons yang dipakai | Dipanggil oleh |
|---|---|---|---|---|---|---|
| 35 | GET | `/api/cs/produksi/lhp` | `area`, `dateFrom`, `dateTo`, `search`, `page` (default 1), `pageSize` (default 50) | — | `LhpListResponse = { data: LhpRow[], summary: LhpSummary, pagination }` | `LhpView.load` |
| 36 | GET | `/api/cs/produksi/lhp/export` | `area`, `dateFrom`, `dateTo`, `search` | — | `LhpExportResponse = { data: LhpRow[], summary, truncated }` (server cap 5000) | `LhpView.handleExport` |
| 37 | GET | `/api/cs/produksi/lhp/efficiency/<view>` | `entity`, `area`, `search`, `page`, `pageSize`, + (`month`) **atau** (`dateFrom`, `dateTo`), + (`entityKey`, `machineKey`) saat detail | — | `EfficiencyResponse` | `LhpEfficiencyView` (efek fetch & export) |

**Detail endpoint efisiensi (#37)**:
- `view` ∈ `entities` | `daily` | `recap` (path segment).
- `entity` ∈ `machine` | `operator`.
- View `recap`: kirim `month` (`YYYY-MM`). View `entities`/`daily`: kirim `dateFrom`+`dateTo`.
- View `daily` (baris diklik): tambahkan `entityKey`; untuk `operator` + `recap`
  tambahkan juga `machineKey`.
- Respons `EfficiencyResponse`: `{ data: EfficiencyRow[], summary, metadata, pagination,
  period: { dateFrom, dateTo, dateBasis: 'created_at' }, unit: 'minutes', complete: true,
  sourceCount, warnings: string[] }`.
- `area` di sini adalah `LhpArea` (`RING_1|RING_2|RING_3|SE`) — DJG tidak punya laporan LHP.

### 3.4 LHP Master (`src/api/lhpMaster.ts`)

Base: `/api/cs/produksi/lhp/master/*` (csServices). List = `{ data, pagination }`;
endpoint tulis menjawab `{ message }` (tanpa body). Memakai `fetchJson`.

| # | Method | URL | Query | Body | Respons yang dipakai | Dipanggil oleh |
|---|---|---|---|---|---|---|
| 38 | GET | `/api/cs/produksi/lhp/master/kode` | `area`, `search`, `page` (default 1), `pageSize` (default 25) | — | `Paginated<KodeLhpRow>` | `MasterKodeLhpView.serverFetcher` |
| 39 | POST | `/api/cs/produksi/lhp/master/kode` | — | `KodeLhpPayload` (server memaksa `source='manual'`) | `{ message }` | `MasterKodeLhpView.handleSubmit` (create) |
| 40 | PUT | `/api/cs/produksi/lhp/master/kode` | — | `{ key: KodeLhpKey, data: Partial<KodeLhpPayload> }` | `{ message }` | `MasterKodeLhpView.handleSubmit` (update) |
| 41 | DELETE | `/api/cs/produksi/lhp/master/kode` | — | `KodeLhpKey` (di body) | void | `MasterKodeLhpView.handleDelete` |
| 42 | GET | `/api/cs/produksi/lhp/master/mesin-alias` | `area`, `search`, `page` (default 1), `pageSize` (default 25) | — | `Paginated<MesinAliasRow>` | `MasterMesinAliasView.serverFetcher` |
| 43 | GET | `/api/cs/produksi/lhp/master/nama-mc` | `area` | — | `{ data: string[] }` → `string[]` | `MasterMesinAliasView` (opsi filter & form) |
| 44 | GET | `/api/cs/produksi/lhp/master/jobdesc-options` | `area` | — | `{ data: string[] }` → `string[]` | `App` (muat opsi Job Description dinamis untuk edit ring/se) |
| 45 | POST | `/api/cs/produksi/lhp/master/mesin-alias` | — | `MesinAliasPayload` (server normalisasi `jobdescNorm`; 409 bila duplikat) | `{ message }` | `MasterMesinAliasView.handleSubmit` (create) |
| 46 | PUT | `/api/cs/produksi/lhp/master/mesin-alias` | — | `{ key: MesinAliasKey, data: MesinAliasPayload }` | `{ message }` | `MasterMesinAliasView.handleSubmit` (update) |

**Tipe** (`types/lhpMaster.ts`):
- `KodeLhpRow { area, kode, sizeNorm, proses, namaMc, size, className, st, source, isActive, updatedAt }`;
  `KodeLhpKey = { area, kode, sizeNorm, proses }`;
  `KodeLhpPayload = { area, kode, sizeNorm, proses, namaMc, size, className, st, isActive }`.
- `MesinAliasRow { area, jobdescNorm, namaMc, isConfirmed, updatedAt }`;
  `MesinAliasKey = { area, jobdescNorm }`;
  `MesinAliasPayload = { area, jobdescNorm, namaMc, isConfirmed }`.

### 3.5 Peta endpoint → pemanggil

Ringkasan cepat "siapa memanggil apa":

| View/Komponen | Endpoint |
|---|---|
| `App` (root) | #1, #2, #3, #16, #44 |
| `UsersView` | #4, #5, #9, #11, #12, #13, #14, #15 |
| `RolesView` | #5, #6, #7, #8, #9, #10 |
| `ProductionModuleView` (via `App`) | #17–#22 (list), #23–#28 (delete), #29–#34 (update) |
| `LhpView` | #35, #36 |
| `LhpEfficiencyView` | #37 |
| `MasterKodeLhpView` | #38, #39, #40, #41 |
| `MasterMesinAliasView` | #42, #43, #45, #46 |
| `LoginView` | (via `App.handleLogin` → #1, #3) |

> **Tidak dikonsumsi** oleh dashboard (ada di backend, tapi tak dipanggil dari sini):
> `/dashboard/all-data`, `/lhp/master-catalog`, `/recent-history/me`, `/logs*`, `/health`.

---

## 4. Layout & Navigasi

### 4.1 Struktur `App.tsx`

`App.tsx` adalah jantung aplikasi (647 baris). Ia memegang **semua** state global dan
merender kerangka layout. Struktur ringkas:

```
<App>
├── (status 'loading')  → layar splash "Memuat dashboard..." (logo JFI)
├── (status 'loggedOut')→ <LoginView onLogin={handleLogin} />
└── (status 'loggedIn')
    <div flex min-h-dvh bg-slate-50>
      ├── overlay mobile (jika sidebarOpen & < lg) → klik = closeSidebar
      ├── <Sidebar activeTab onSelectTab isAdmin canManageRoles lhpAccess
      │           masterAccess open onClose user onLogout />
      └── <div flex-1 flex-col>
          ├── <Header title={headerTitle} onToggleSidebar />
          └── <main p-6 lg:p-8>
              └── <div max-w-[1440px]>
                  ├── banner error (jika `error`) + tombol "Coba Lagi" (→ fetchData)
                  └── {activeTab === '…' && <View/>}   // 17 cabang tab
      ├── <DetailModal visible title data onClose />
      └── {editTarget && <EditRecordModal … />}
    </div>
```

**State yang dipegang `App`**:

| State | Tipe | Fungsi |
|---|---|---|
| `auth` | `AuthState` | status login + `AuthUser`. |
| `activeTab` | `TabId` | tab aktif (default `'overview'`). |
| `sidebarOpen` | `boolean` | drawer sidebar mobile. |
| `error` | `string \| null` | galat fetch stats (banner). |
| `loading` | `boolean` | loading stats overview. |
| `dateRange` | `DateRange` | filter periode overview (default `EMPTY_RANGE`). |
| `stats` | `DashboardStats \| null` | data overview. |
| `jobDescByArea` | `Partial<Record<LhpArea,string[]>>` | opsi Job Description dinamis per area. |
| `modalData` | `{ visible, title, data }` | kontrol `DetailModal`. |
| `editTarget` | `{ module: ModuleKey; record } \| null` | target `EditRecordModal`. |
| `editSaving` / `editError` | — | status simpan edit. |
| `reloadTokens` | `Record<ModuleKey, number>` | bump per-modul → memaksa tabel refetch setelah edit. |

**Efek penting**:
- `useEffect` validasi sesi saat mount (§2.5).
- `useEffect` `setUnauthorizedHandler` → logout paksa pada 401.
- `useEffect` fetch stats: saat `loggedIn`, `fetchData()` sekali + `setInterval(fetchData, 30000)`
  (auto-refresh **30 detik**), dibersihkan saat unmount. **Hanya stats** yang di-timer;
  tabel modul & LHP fetch sendiri saat mount.
- `useEffect` muat `jobDescByArea`: `Promise.all(LHP_AREAS.map(a => listJobdescOptions(a)))`,
  kegagalan di-swallow (fallback ke daftar statis).
- Dua `useEffect` guard tab LHP/Master.

**Handler kunci**:
- `handleSelectTab` — set tab + tutup drawer.
- `handleLogin` — login → set token → getMe → gate dashboard → set user.
- `logout` — clear token + state.
- `fetchData` — hitung `df/dt/module` dari `dateRange` + `home`, panggil `api.getStats`, set `stats`/`error`.
- `handleApplyRange` / `handleResetRange` — update `dateRange` (reset → `EMPTY_RANGE`).
- `openEdit` / `closeEdit` / `handleSaveEdit` — buka modal edit, `toPayload`, panggil `api.update*`,
  bump `reloadTokens[module]`, tangani 403 ("Anda tidak berhak mengubah data ini.").

**Home context** (dihitung `useMemo`):

```ts
const home: HomeContext = auth.status === 'loggedIn'
  ? homeContextFor(auth.user)
  : { kind: 'management', area: null, title: 'Dashboard' };
```

`headerTitle = activeTab === 'overview' ? home.title : TAB_TITLES[activeTab]`.

### 4.2 Sidebar

`src/components/Sidebar.tsx` — lebar tetap **280px**, putih, border kanan slate-200,
`sticky top-0`, tinggi `100dvh`. Di `< lg` (< 1024px) menjadi **drawer off-canvas**
(translate-X + backdrop blur, dikontrol `open`/`onClose`).

Struktur:
1. **Brand header** — chip "JFI" + "JEIL FAJAR INDONESIA" + "Dashboard Produksi" + tombol X (mobile).
2. **Item Dashboard** (selalu tampil) — id `overview`, label "Dashboard", ikon `LayoutDashboard`.
3. **Divider**.
4. **Kategori** (collapsible, header uppercase 11px/800 + chevron):
   - **Dashboard Production** — `ring1` (Ring 1, `Disc`), `ring2` (Ring 2, `CircleDot`),
     `ring3` (Ring 3, `Disc`), `se` (Sealing Element, `ShieldCheck`),
     `djg` (Double Jacket Gasket, `Boxes`), `gnm` (Gasket Non Metal, `Boxes`). Selalu tampil.
   - **Laporan** — `lhp` (LHP, `ClipboardList`). Hanya bila `lhpAccess` (`lhp:read`).
   - **Master Data** — `master-kode-lhp` (label **"Tabel Effisien"**, `Layers`),
     `master-mesin-alias` (label **"Tabel Job Desc"**, `Cog`). Hanya bila `masterAccess`
     (`lhp:master:read`).
   - **Settings** — `users` (User Management, `Users`) bila `isAdmin` (`users:manage`);
     `roles` (Role & Hak Akses, `KeyRound`) bila `canManageRoles` (`roles:manage`).
     Kategori Settings disembunyikan jika `items` kosong (`filter(cat => cat.items.length > 0)`).
5. **User footer** — avatar inisial (2 huruf dari `full_name`/`username`), nama + `@username`,
   tombol logout (`LogOut`, `.btn-danger`).

Item aktif → solid `bg-slate-900 text-white`; non-aktif → `text-slate-600 hover:bg-slate-100`.

> **Perbedaan label penting**: label sidebar ≠ `TAB_TITLES`. `master-kode-lhp`
> berlabel "Tabel Effisien" di sidebar, tapi judul header = "Tabel Effisien" (sama);
> `master-mesin-alias` berlabel "Tabel Job Desc" (header juga "Tabel Job Desc").

### 4.3 Header

`src/components/Header.tsx` — bar sticky (`top-0 z-20`), putih semi-transparan +
`backdrop-blur`, `px-4 sm:px-6 lg:px-8 py-4`. Isi:
- Tombol hamburger (`Menu`) — **hanya tampil < lg**, memanggil `onToggleSidebar`.
- `<h1>` judul halaman (18px/800, `truncate`) = `headerTitle` dari `App`.

### 4.4 Main content area

`<main className="flex-1 p-6 lg:p-8">` dengan pembungkus `max-w-[1440px] mx-auto`.
Di dalamnya:
- **Banner error** global (bila `error`): kotak merah dengan tombol "Coba Lagi" → `fetchData`.
- **Satu view aktif** dipilih via `{activeTab === '…' && …}`:
  - `users` (butuh `canManageUsers`) → `<UsersView/>`.
  - `roles` (butuh `canManageRoles`) → `<RolesView/>`.
  - `overview` (butuh `stats`) → `<OverviewView …/>` (menerima `stats`, `dateRange`,
    `loading`, `onApply`, `onReset`, `onSelectTab`, `home`, `user`).
  - `ring1|ring2|ring3|djg|se|gnm` → `<ProductionModuleView<T> …/>` dengan kolom &
    fetcher spesifik (lihat §5).
  - `lhp` → `<LhpReportsView onOpen={…}/>` (mengalihkan ke tab laporan).
  - `lhp-normal` → `<LhpView user/>`.
  - `lhp-eff-mesin|operator` → `<LhpEfficiencyView entity=… />`.
  - `lhp-rekap-mesin|operator` → `<LhpEfficiencyView entity=… recap />`.
  - `master-kode-lhp` → `<MasterKodeLhpView user canManage/>`.
  - `master-mesin-alias` → `<MasterMesinAliasView user canManage/>`.

### 4.5 Modal & dialog

**1. `DetailModal` (`components/DetailModal.tsx`)** — read-only, dikontrol `modalData`.
- Render `null` bila `!visible || !data`.
- Header: "Detail Record: {title} #{data.id}" + "Input pada {createdAt}".
- 4 seksi bersyarat:
  1. **Informasi Pekerjaan & SO** — `soNo`, `namaOperator`, `jobDescription`, `typeProduct`,
     `type1`, `type2`, `notedJobdesc`.
  2. **Spesifikasi Produk & Material** — `productName`, `materialType`, `materialNoted`,
     `size`, `class`, `thickness`, `notedSizeOdId`, `notedMaterial`, `innerDiameter`,
     `outerDiameter`, `metal`, `filler`, `hoop`, `innerRing`, `outerRing`.
  3. **Waktu Pengerjaan & Output** — `timeStart`, `timeEnd`, `timeNote`, `shift`, `reject`,
     `finishGoodFG ?? fg ?? 0`, `rework`.
  4. **Breakdown Non-Produktif (menit)** — ditampilkan hanya jika `gantiOrderA`/`repairB`
     ada: `gantiOrderA`, `repairB`, `materialTungguC`, `operatorD`, `maintenanceE`, `checkingF`.
- Field `renderField(label, value, highlight)` — nilai kosong → `'-'`.

**2. `EditRecordModal` (`components/EditRecordModal.tsx`)** — form edit record produksi.
- Props: `visible, title, fields: EditField[], initial, saving, error, onClose, onSave`.
- Field deskriptor (`EditField`) berasal dari `utils/moduleFields.ts` (`moduleFieldsWithJobDesc`).
- Seed form dari `initial` setiap kali modal (re)buka; `time` dinormalisasi `toHHMM` (`HH:MM:SS` → `HH:MM`).
- Validasi: field `required` kosong → blok submit + tampilkan daftar; dukungan "noted hints"
  (bila enum = `"Tidak Ada Pilihan"` maka field catatan pasangannya wajib, dari `ENUM_NOTED_RULES`).
- Seksi berurutan: `identitas → material → waktu → downtime → hasil → catatan`
  (`SECTION_META` memberi label & hint). Downtime menampilkan **Total Stop** otomatis.
- Tutup via Escape (kecuali sedang `saving`) / klik overlay / tombol Batal.
- Submit → `onSave(payload)`; `number` kosong → `null`, `time` kosong → `null` (atau `''` bila required).
- Catatan UI: "Nama operator tidak dapat diubah dari dashboard."

**3. `Dialog` (`components/Dialog.tsx`)** — dialog imperatif (pengganti `window.confirm/alert/prompt`).
- `confirmDialog(options) → Promise<boolean>` — dipakai hapus data & konfirmasi.
- `alertDialog(options) → Promise<void>` — dipakai notifikasi (mis. "Tidak Ada Data").
- `promptDialog(options) → Promise<string|null>` — dipakai reset password (`masked`).
- Di-*mount* manual ke `document.body` via `createRoot`; Escape = dismiss; `role="dialog" aria-modal`.

**Modal inline lain** (bukan komponen bersama, didefinisikan di view-nya):
`MasterKodeLhpView` (form Tambah/Edit Kode), `MasterMesinAliasView` (form Tambah/Edit Job Desc),
`UsersView` (form Tambah Pengguna + panel **Atur Hak Akses/override**),
`RolesView` (form Tambah/Edit Role + panel **Atur Hak Akses role**).

### 4.6 Daftar tab + permission

Sumber: `src/tabs.ts` (`TabId`), `src/components/Sidebar.tsx` (label & gate),
`src/auth/permission.ts` (kode). Gate diterapkan **di dua tempat**: item sidebar hanya
render bila lolos, dan view hanya render bila tab + permission lolos.

| TabId | `TAB_TITLES` | Label Sidebar | Kategori Sidebar | Permission dibutuhkan |
|---|---|---|---|---|
| `overview` | Dashboard | Dashboard | (item mandiri) | `dashboard:access` |
| `ring1` | Ring 1 | Ring 1 | Dashboard Production | `dashboard:access` |
| `ring2` | Ring 2 | Ring 2 | Dashboard Production | `dashboard:access` |
| `ring3` | Ring 3 | Ring 3 | Dashboard Production | `dashboard:access` |
| `djg` | Double Jacket Gasket | Double Jacket Gasket | Dashboard Production | `dashboard:access` |
| `se` | Sealing Element | Sealing Element | Dashboard Production | `dashboard:access` |
| `gnm` | Gasket Non Metal | Gasket Non Metal | Dashboard Production | `dashboard:access` |
| `lhp` | Laporan LHP | LHP | Laporan | `lhp:read` |
| `lhp-normal` | LHP Normal | — (sub-halaman) | — | `lhp:read` |
| `lhp-eff-mesin` | Efisiensi Mesin | — | — | `lhp:read` |
| `lhp-eff-operator` | Efisiensi Operator | — | — | `lhp:read` |
| `lhp-rekap-mesin` | Rekap Efisiensi Mesin | — | — | `lhp:read` |
| `lhp-rekap-operator` | Rekap Efisiensi Operator | — | — | `lhp:read` |
| `master-kode-lhp` | Tabel Effisien | Tabel Effisien | Master Data | `lhp:master:read` (baca) / `lhp:master:manage` (CRUD) |
| `master-mesin-alias` | Tabel Job Desc | Tabel Job Desc | Master Data | `lhp:master:read` / `lhp:master:manage` |
| `users` | User Management | User Management | Settings | `users:manage` |
| `roles` | Role & Hak Akses | Role & Hak Akses | Settings | `roles:manage` |

> Sub-tab LHP (`lhp-normal`, `lhp-eff-*`, `lhp-rekap-*`) **tidak** muncul sebagai item
> sidebar; dicapai via menu `LhpReportsView` (tab `lhp`) yang memanggil `onOpen(report)`.

---

## 5. Daftar Halaman / View

Ada **12 file view** di `src/views/**` (10 di `views/`, 2 di `views/home/`). Karena
`ProductionModuleView` generik dipakai 6×, jumlah **halaman yang dirender** lebih banyak
(lihat peta tab §4.6).

### 5.1 `views/LoginView.tsx` — Gerbang Login

- **Tujuan**: autentikasi; satu-satunya layar saat `status === 'loggedOut'`.
- **Endpoint**: tidak langsung — submit memanggil `onLogin` → `App.handleLogin` (#1, #3).
- **Komponen utama**: form dengan ikon `User`/`Lock`, banner error, tombol `LogIn`.
- **Fitur**:
  - Validasi klien: username & password wajib; jika kosong → "Nama pengguna dan kata sandi wajib diisi."
  - `submitting` menonaktifkan tombol ("Memproses...").
  - Galat dari `onLogin` ditampilkan di banner merah (mis. akun tanpa `dashboard:access`).
  - Branding "JEIL FAJAR INDONESIA", subjudul "Masuk untuk mengakses dashboard produksi",
    footer "Akses terbatas untuk tim produksi & manajemen."
  - `autoComplete` username / current-password.

### 5.2 `views/OverviewView.tsx` — Dashboard Overview

- **Tujuan**: halaman utama (`overview`). Menyajikan header identitas + filter periode,
  lalu mendelegasikan KPI/chart ke `ManagementHome` atau `ForemanHome`.
- **Endpoint**: tidak fetch sendiri — menerima `stats` dari `App` (yang memanggil #16).
- **Props**: `stats, dateRange, loading, onApply, onReset, onSelectTab, home, user`.
- **Komponen utama**: `ModuleHeader`, `ManagementHome`, `ForemanHome`, tombol preset,
  input tanggal, chip (area/periode/role).
- **Fitur**:
  - **Header**: eyebrow ("Produksi · Area Anda" bila foreman, else "Analitik · Ringkasan Produksi"),
    judul = `home.title`, deskripsi sesuai konteks, chip area (bila foreman), chip periode,
    chip `user.role_name`.
  - **Panel "Periode Laporan"**: preset cepat (Hari Ini / 1 Minggu / 1 Bulan dari
    `DATE_PRESETS`), rentang khusus (date input dari/sampai), tombol **Terapkan** & **Reset**,
    validasi "Tanggal mulai harus sebelum tanggal selesai", hint "Ada perubahan periode
    yang belum diterapkan."
  - Merender `ForemanHome` (jika `home.kind === 'foreman' && home.area`) atau
    `ManagementHome` (selain itu).

**Home context (`utils/roleHome.ts` + `utils/areas.ts`)**:

```ts
export function homeContextFor(user: AuthUser): HomeContext {
  const area = foremanAreaOfRole(user.role_name);
  if (area) return { kind: 'foreman', area, title: `Dashboard ${AREA_LABELS[area]}` };
  return { kind: 'management', area: null, title: 'Dashboard' };
}
```

- `FOREMAN_ROLE_TO_AREA`: `FOREMAN_RING_1→RING_1`, `FOREMAN_RING_2→RING_2`,
  `FOREMAN_RING_3→RING_3`, `FOREMAN_SE→SE`, `FOREMAN_DJG→DJG`.
  (Tidak ada `FOREMAN_GNM` → GNM selalu jatuh ke management.)
- `AREA_LABELS`: `RING_1→"Ring 1"`, `RING_2→"Ring 2"`, `RING_3→"Ring 3"`,
  `SE→"Sealing Element"`, `DJG→"Double Jacket Gasket"`, `GNM→"Gasket Non Metal"`.
- Efek: foreman → judul "Dashboard Ring 1" (mis.), stats di-scope `module=<area>`,
  dan home menampilkan varian `ForemanHome`. Non-foreman/ADMIN/management →
  "Dashboard", stats lintas lini, varian `ManagementHome`.

#### 5.2a `views/home/ManagementHome.tsx` — Panel Home Management

- **Tujuan**: KPI + analitik lintas lini.
- **Data**: `stats: DashboardStats` (tak fetch sendiri).
- **Komponen utama & fitur**:
  - **KPI strip** (4 kolom): `MetricCard` "Total Lembar Kerja" (`totalRecords`, unit Jobs),
    "Total Finish Good (FG)" (`totalFinishGood`, Pcs), "Durasi Non-Produktif"
    (`totalNonProductiveMinutes`, Menit), dan **`ModuleShareCard`** (sebaran per modul —
    daftar bar peringkat + tombol "Detail" → `onSelectTab('lhp')`).
  - **Panel analitik**: `ModuleDistributionChart` (Doughnut `stats.moduleCounts`) dan
    `NonProductiveBreakdownChart` (Bar horizontal `stats.nonProductiveBreakdown`).
  - **Panel operator & aktivitas**: `TopOperatorsChart` (`stats.topOperators`) dan
    `RecentActivitiesCard` (`stats.recentActivities`, 15 terakhir).
  - Mengekspor komponen reusable: `Panel` (shell panel) & `RecentActivitiesCard`
    (dipakai juga oleh `ForemanHome`).

#### 5.2b `views/home/ForemanHome.tsx` — Panel Home Foreman (per-area)

- **Tujuan**: KPI + analitik **ter-scope satu area** (backend memfilter via `module`).
- **Props**: `stats`, `area: ProductionArea`.
- **Komponen utama & fitur**:
  - **KPI strip** (4 kolom): "Total Lembar Kerja", "Total Finish Good (FG)",
    "Durasi Non-Produktif", dan kartu "Lini Produksi" (`AREA_LABELS[area]`).
  - **Panel analitik**: `NonProductiveBreakdownChart` + `TopOperatorsChart` (keduanya
    dari stats yang sudah ter-scope area).
  - **`RecentActivitiesCard`** dengan judul `"Aktivitas {AREA_LABELS[area]} Terbaru"`.
  - Tidak menampilkan `ModuleDistributionChart`/`ModuleShareCard` (tidak relevan per-area).

### 5.3 `views/ProductionModuleView.tsx` — Shell Generik Modul Produksi

- **Tujuan**: shell bersama untuk **6 modul** (Ring 1/2/3, DJG, SE, GNM). Dipakai 6×
  di `App` dengan prop berbeda (icon, label, title, description, `fgKey`, `rejectKey`,
  `columns`, `server.fetcher`, dan handler detail/edit/delete).
- **Endpoint** (via prop `server.fetcher` yang dipasang di `App`):
  - List: `api.getRingSatu/getRingDua/getRingTiga/getDjg/getSe/getGnm` (#17–#22).
  - Delete: `api.delete*` (#23–#28) dipasang sebagai `onDelete` (hanya bila `canDelete`).
  - Update: `api.update*` (#29–#34) dipanggil `App.handleSaveEdit` (hanya bila `canUpdate`).
- **Komponen utama**: `ModuleHeader`, KPI strip (`<dl>` + ikon), `DataTable<T>`.
- **Fitur**:
  - **Hierarki 3 level**: (1) page header — eyebrow "Produksi · Lembar Kerja", ikon, judul,
    deskripsi, chip label modul; (2) **KPI strip** — Total Baris (`total`), Finish Good
    (halaman), Reject (halaman) dihitung dari `rows` halaman aktif; (3) **DataTable**.
  - KPI FG/Reject dihitung dari baris halaman yang terlihat (`fgKey`/`rejectKey`) — jadi
    angkanya selalu cocok dengan tabel.
  - `DataTable` di-`key={moduleKey}` + `hideHeader` (header sudah dari level 1), menerima
    `onViewDetail` (buka `DetailModal`), `onEdit` (buka `EditRecordModal`), `onDelete`,
    `reloadToken`.

**Konfigurasi 6 modul di `App.tsx`**:

| Tab | moduleKey | Ikon | Label | Title | fgKey | rejectKey |
|---|---|---|---|---|---|---|
| ring1 | `ring1` | `Disc` | Ring 1 | Produksi Ring 1 | `finishGoodFG` | `reject` |
| ring2 | `ring2` | `CircleDot` | Ring 2 | Produksi Ring 2 | `finishGoodFG` | `reject` |
| ring3 | `ring3` | `Disc` | Ring 3 | Produksi Ring 3 | `finishGoodFG` | `reject` |
| djg | `djg` | `Boxes` | DJG | Produksi DJG (Double Jacket Gasket) | `fg` | `reject` |
| se | `se` | `ShieldCheck` | SE | Produksi SE (Sealing Element) | `finishGoodFG` | `reject` |
| gnm | `gnm` | `Boxes` | GNM | Produksi GNM (Gasket Non Metal) | `finishGoodFG` | `reject` |

**Kolom tabel per modul** (ringkas):
- **Ring 1/2**: Waktu, Nomor SO, Nama Operator, Nama Produk, Size, Class, Mulai, Selesai, FG (Qty).
- **Ring 3**: + kolom **Job Description** (setelah Operator).
- **DJG**: Waktu, Nomor SO, Nama Operator, Nama Produk, Tipe Produk, ID, OD, Metal, Filler, Mulai, Selesai, FG.
- **SE**: Waktu, Nomor SO, Nama Operator, Jobdesc, Size, Class, Hoop, Filler, Mulai, Selesai, FG.
- **GNM**: Waktu, Nomor SO, Nama Operator, Job Description, Size, Class, Type 1, Type 2, Thickness, Mulai, Selesai, FG.

**`DataTable` (`components/DataTable.tsx`)** — dua mode:
- **Server mode** (`server={{ fetcher }}`): search (debounce 300ms), filter tanggal
  (dateFrom/dateTo), paginasi server (`page`/`pageSize`, opsi 10/15/25/50/100),
  skeleton loading, guard request-id (anti race). Sorting **hanya client** (di halaman aktif).
  Export Excel = refetch 100 baris pertama lalu `exportModuleTableToExcel`.
- **Client mode** (`data={...}`): filter/sort/paginasi in-memory (dipakai view lain; filter
  tanggal memakai `item.createdAt`).
- Aksi per baris: Detail (`Eye`), Edit (`Pencil`, bila `onEdit`), Hapus (`Trash2`, bila
  `onDelete`, dengan `confirmDialog`).
- Callback `onTotalChange` & `onRowsChange` (dipakai KPI strip).

### 5.4 `views/LhpReportsView.tsx` — Menu Pemilih Laporan LHP

- **Tujuan**: tab `lhp`; kartu pemilihan laporan. Bila laporan dipilih, ia langsung
  merender `LhpEfficiencyView` yang sesuai (untuk efisiensi/rekap); untuk "normal",
  memanggil `onOpen('normal')` agar `App` berpindah tab.
- **Endpoint**: tidak langsung (delegasi ke `LhpEfficiencyView`).
- **Fitur**: tiga grup kartu — "LHP Normal" (1), "Efisiensi" (2: Mesin, Operator),
  "Rekap" (2: Mesin, Operator). Klik → `setSelected(id)` + `onOpen(id)`.

### 5.5 `views/LhpView.tsx` — LHP Normal

- **Tujuan**: tab `lhp-normal`; tabel Laporan Hasil Produksi per area, diperkaya master KODE.
- **Endpoint**: #35 (`getLhp`) untuk tabel; #36 (`getLhpForExport`) untuk ekspor.
- **Komponen utama**: `ModuleHeader`, panel filter, KPI strip, tabel custom (kolom dari
  `LHP_COLUMNS`), paginasi, tombol Muat Ulang / Export Excel.
- **Fitur**:
  - **Filter**: Area (select; **terkunci** oleh peran foreman via `foremanAreaOfRole` +
    `LHP_AREAS`), Bulan (`type="month"` → `lhpMonthRange`), Dari/Sampai tanggal,
    Kata kunci (operator/mesin/SO). Tombol "Terapkan Filter".
  - **KPI strip**: Total Baris, Rata-rata Eff, Kualitas Data (badge "ambigu"/"Kode lengkap",
    + badge "Terpotong 5000" bila `truncated`/total > 5000).
  - **Tabel**: kolom per area dari `LHP_COLUMNS` (Ring memakai `RING_COLUMNS`; SE menghapus
    `keterangan` dan mengganti `orIr` → "TYPE"). Sel `shift` menampilkan "(turunan)" bila
    `shiftSource === 'DERIVED'`. Angka `toLocaleString('id-ID')`; persen max 3 desimal.
  - **Ekspor Excel** (`exportLhpToExcel`): fetch semua baris via `/lhp/export`, bangun workbook
    3 baris header + data + blok RINGKASAN, unduh `LHP_<area>_<from>_<to>.xlsx`.
  - Paginasi (25/50/100), navigasi Sebelumnya/Berikutnya.

### 5.6 `views/LhpEfficiencyView.tsx` — Efisiensi Mesin/Operator

- **Tujuan**: tab `lhp-eff-mesin`, `lhp-eff-operator`, `lhp-rekap-mesin`, `lhp-rekap-operator`.
  Menampilkan ringkasan efisiensi per mesin/operator, rincian harian, dan rekap bulanan.
- **Endpoint**: #37 (`getLhpEfficiency`).
- **Props**: `user`, `entity: 'machine'|'operator'`, `recap?: boolean`.
- **Fitur**:
  - **Tiga mode view**: `entities` (daftar ringkas) → `daily` (rincian harian saat baris
    diklik) → `recap` (rekap bulanan; waktu dalam **jam**, bukan menit).
  - **Filter**: Area (terkunci bila foreman & area LHP), Bulan (wajib untuk recap) atau
    rentang tanggal (non-recap), pencarian nama; tombol Terapkan.
  - **Guard**: foreman `DJG` (`mapped === 'DJG'` non-unrestricted) → "Laporan LHP tidak
    tersedia untuk area DJG." Non-ADMIN/`*` dibatasi ke area-nya.
  - **Tabel**: kolom dinamis (workMinutes, A–F, totalStop, productionMinutes, timeEfficiency,
    quantity, capacity, reject/recondition, productivity, efficiency). Tampilan **menit**
    (entities/daily) atau **jam** (recap). Kolom identitas menyesuaikan entity (mesin vs
    operator + MC/Proses).
  - **Footer total**: baris TOTAL / RATA-RATA / TOTAL (JAM) / RATA-RATA (JAM) dari
    `result.summary`, dengan pembagian `workDays`.
  - **Panel sekunder** (mode detail): Jumlah Operator (mesin) & Hari Kerja.
  - **Ekspor Excel**: fetch semua halaman (pageSize 200, paralel per halaman) → `exportRowsToExcel`.
  - Warnings dari `result.warnings` ditampilkan sebagai banner amber.
  - `AbortController` membatalkan fetch saat query berubah.

### 5.7 `views/MasterKodeLhpView.tsx` — Master KODE (Tabel Effisien)

- **Tujuan**: tab `master-kode-lhp`; CRUD master KODE (mesin, size, proses, standar waktu)
  per area — memperkaya laporan LHP.
- **Endpoint**: #38 (list), #39 (create), #40 (update), #41 (delete).
- **Komponen utama**: `ModuleHeader`, filter area, modal form (inline), `DataTable<KodeLhpRow>`,
  `confirmDialog`/`alertDialog`.
- **Fitur**:
  - **Filter Area** (select; terkunci bila foreman). `DataTable`'s search box mengisi `search`.
  - **Tambah/Edit** (hanya `canManage` = `lhp:master:manage`): modal dengan field Area
    (readonly saat edit), Kode*, Size Norm, Proses, Nama MC*, Size, Class, ST (menit, number),
    Aktif (checkbox). Validasi: Kode & Nama MC wajib; ST harus angka.
  - **Hapus** (hanya `canManage`): `confirmDialog` + `deleteKodeLhp(key)` (key komposit
    `{area, kode, sizeNorm, proses}`).
  - Kolom tabel: Kode, Size Norm, Proses, Nama MC, Size, Class, ST, Source (badge, readonly),
    Status (Aktif/Nonaktif).
  - Reload via `reloadToken` (mengganti identitas `server` → DataTable refetch).
  - Banner notice (sukses) / error.

### 5.8 `views/MasterMesinAliasView.tsx` — Master Job Desc (Tabel Job Desc)

- **Tujuan**: tab `master-mesin-alias`; CRUD pemetaan alias job description → nama mesin per area.
- **Endpoint**: #42 (list), #43 (`listNamaMcOptions`), #45 (create), #46 (update).
  (Tidak ada delete di UI.)
- **Komponen utama**: `ModuleHeader`, filter area + Nama MC, modal form (inline),
  `DataTable<MesinAliasRow>`.
- **Fitur**:
  - **Filter**: Area (terkunci bila foreman) + **Nama MC** (select dari `listNamaMcOptions`;
    nilainya dipakai sebagai `search` tabel karena endpoint hanya menerima `area`+`search`).
  - **Tambah/Edit** (hanya `canManage`): field Area (readonly saat edit), Job Desc*
    (server menormalisasi uppercase + rapikan spasi), Nama MC (select dari opsi area; boleh
    kosong = draft), Terkonfirmasi (checkbox). Validasi: Job Desc wajib.
  - Kolom tabel: Area, Jobdesc Norm, Nama MC, Status (Terkonfirmasi/Draft), Diperbarui.
  - Dua efek memuat opsi Nama MC (untuk filter & untuk form modal, per area).
  - Reload via `reloadToken`.

### 5.9 `views/UsersView.tsx` — Manajemen Pengguna

- **Tujuan**: tab `users` (perlu `users:manage`); kelola akun yang bisa mengakses dashboard.
- **Endpoint**: #4 (list users), #5 (list roles), #9 (list permissions), #11/#12 (overrides),
  #13 (update user), #14 (delete), #15 (create).
- **Komponen utama**: heading + tombol Muat Ulang/Tambah, modal Tambah Pengguna,
  modal **Atur Hak Akses** (override per-user), `DataTable<UserTableRow>`,
  `confirmDialog`/`promptDialog`.
- **Fitur**:
  - **Tambah Pengguna**: username, password, full_name, role (select dari `listRoles`).
  - **Ubah role inline** (select di kolom Aksi) → `updateUser(id, { role_id })`.
  - **Reset Sandi**: `promptDialog` (masked) → `updateUser(id, { password })`.
  - **Hapus**: `confirmDialog` → `deleteUser`.
  - **Override per-user** (`openOverrides`): muat permissions + roles + `listUserOverrides`;
    tiap kode izin punya segmen **Izinkan / Default / Tolak** (`OverrideSegmented`);
    simpan → `setUserOverrides` (hanya yang ≠ DEFAULT); berlaku setelah login ulang.
  - Kolom: Nama Pengguna, Nama Lengkap, Role (badge warna per role), Izin Akses
    (jumlah izin + tombol "Atur Izin"), Dibuat Pada, Aksi.

### 5.10 `views/RolesView.tsx` — Role & Hak Akses

- **Tujuan**: tab `roles` (perlu `roles:manage`); CRUD role + set izin per role.
- **Endpoint**: #5 (list roles), #9 (list permissions), #6 (create), #7 (update),
  #8 (delete), #10 (set role permissions).
- **Komponen utama**: heading + tombol Muat Ulang/Tambah, modal form Role,
  modal Atur Hak Akses role (checkbox), `DataTable<RoleTableRow>`, `confirmDialog`.
- **Fitur**:
  - **Tambah/Edit Role**: nama (auto-uppercase; pola `^[A-Za-z0-9_]+$`), deskripsi.
    Nama role `ADMIN` tidak bisa diubah.
  - **Hapus Role**: dilarang untuk `ADMIN`; `confirmDialog` → `deleteRole`.
  - **Atur Hak Akses role**: daftar izin (checkbox) + "Pilih Semua"/"Bersihkan" →
    `setRolePermissions(id, codes)`. Berlaku setelah login ulang.
  - Kolom: Nama Role (badge), Deskripsi, Hak Akses (jumlah izin), Dibuat, Aksi.

### 5.11 Peta tab → view

| TabId | Komponen | File |
|---|---|---|
| `overview` | `OverviewView` → `ManagementHome`/`ForemanHome` | `views/OverviewView.tsx`, `views/home/*` |
| `ring1` | `ProductionModuleView<RingSatuRecord>` | `views/ProductionModuleView.tsx` |
| `ring2` | `ProductionModuleView<RingDuaRecord>` | idem |
| `ring3` | `ProductionModuleView<RingTigaRecord>` | idem |
| `djg` | `ProductionModuleView<DjgRecord>` | idem |
| `se` | `ProductionModuleView<SeRecord>` | idem |
| `gnm` | `ProductionModuleView<GnmRecord>` | idem |
| `lhp` | `LhpReportsView` | `views/LhpReportsView.tsx` |
| `lhp-normal` | `LhpView` | `views/LhpView.tsx` |
| `lhp-eff-mesin` | `LhpEfficiencyView entity="machine"` | `views/LhpEfficiencyView.tsx` |
| `lhp-eff-operator` | `LhpEfficiencyView entity="operator"` | idem |
| `lhp-rekap-mesin` | `LhpEfficiencyView entity="machine" recap` | idem |
| `lhp-rekap-operator` | `LhpEfficiencyView entity="operator" recap` | idem |
| `master-kode-lhp` | `MasterKodeLhpView` | `views/MasterKodeLhpView.tsx` |
| `master-mesin-alias` | `MasterMesinAliasView` | `views/MasterMesinAliasView.tsx` |
| `users` | `UsersView` | `views/UsersView.tsx` |
| `roles` | `RolesView` | `views/RolesView.tsx` |

---

## 6. Catatan Migrasi ke Next.js

### 6.1 Yang menjadi **route** (App Router)

Karena routing lama = state `activeTab`, setiap `TabId` menjadi segmen route. Rekomendasi
(selaras `RENCANA-MIGRASI.md` §4.1) di bawah grup `(dashboard)`:

| Tab lama | Route Next.js usulan | Guard permission | Catatan render |
|---|---|---|---|
| `overview` | `/dashboard` | `dashboard:access` | Server/Client — data via fetch stats. |
| `ring1..ring3`, `djg`, `se`, `gnm` | `/dashboard/{ring-1,ring-2,ring-3,djg,se,gnm}` | `dashboard:access` | Client (tabel interaktif). |
| `lhp` | `/dashboard/lhp` | `lhp:read` | Client (menu). |
| `lhp-normal` | `/dashboard/lhp/normal` | `lhp:read` | Client (tabel besar). |
| `lhp-eff-{machine,operator}` | `/dashboard/lhp/efisiensi/{machine,operator}` | `lhp:read` | Client. |
| `lhp-rekap-{machine,operator}` | `/dashboard/lhp/rekap/{machine,operator}` | `lhp:read` | Client. |
| `master-kode-lhp` | `/dashboard/master/kode-lhp` | `lhp:master:read` | Client (CRUD). |
| `master-mesin-alias` | `/dashboard/master/mesin-alias` | `lhp:master:read` | Client (CRUD). |
| `users` | `/dashboard/users` | `users:manage` | Client (CRUD + override). |
| `roles` | `/dashboard/roles` | `roles:manage` | Client (CRUD + izin). |

Ganti navigasi `setActiveTab('x')` menjadi `router.push('/dashboard/…')` / `<Link>`.
Judul header dapat diambil dari segmen route (padanan `TAB_TITLES`).

### 6.2 Yang menjadi **Client Component**

Hampir seluruh view bersifat interaktif (state, efek, fetch di browser, Chart.js, SheetJS) →
`"use client"`:

- `LoginView` (form + state), `OverviewView` + `home/*` (chart, filter periode).
- `ProductionModuleView` + `DataTable` (search, sort, paginasi, modal).
- `LhpView`, `LhpEfficiencyView`, `LhpReportsView` (tabel besar, fetch berparameter).
- `MasterKodeLhpView`, `MasterMesinAliasView`, `UsersView`, `RolesView` (CRUD + modal).
- `Sidebar`, `Header`, `DetailModal`, `EditRecordModal`, `Dialog` (imperatif), semua chart.

**Server Component** yang layak: layout `(dashboard)/layout.tsx` (kerangka + guard
permission di server via `middleware.ts`/session), dan halaman pembungkus tipis yang
memvalidasi sesi lalu merender client component.

### 6.3 Komponen yang bisa dipakai ulang hampir apa adanya

Reusable lintas-area (entry operator + dashboard) — pindahkan ke `components/` bersama:

| Komponen | Catatan porting |
|---|---|
| `DataTable` | Generik (server & client mode). Pertahankan API `server.fetcher`, `columns`, `reloadToken`. |
| `MetricCard`, `ModuleHeader` | Murni presentasional. |
| `DetailModal`, `EditRecordModal` | Presentasional + form; `EditRecordModal` bergantung `EditField` dari `utils/moduleFields.ts`. |
| `Dialog` (`confirmDialog`/`alertDialog`/`promptDialog`) | Imperatif `createRoot` — di Next.js bisa dipertahankan (client-only) atau diganti portal/context. |
| `Charts/*` | Chart.js + react-chartjs-2; `"use client"` wajib (butuh DOM). |
| `utils/excelExporter.ts`, `utils/lhpExport.ts` | SheetJS; client-only. |
| `utils/dateRange.ts`, `utils/lhpPeriod.ts`, `utils/areas.ts`, `utils/moduleFields.ts`, `utils/moduleLabels.ts`, `utils/roleHome.ts` | Logika murni — pindahkan sebagai `lib/` (bisa dipakai server & client). |
| `auth/token.ts` | **Perlu keputusan**: tetap localStorage (client) atau pindah cookie httpOnly (SSR-friendly). Lihat `RENCANA-MIGRASI.md` §1. |
| `auth/permission.ts` | `hasPermission` dipakai di server guard & client UI. |
| `types/*` | Tipe bersama (produksi, LHP, LHP master, auth). |
| `api/*` | Ganti `fetch(API_BASE_URL + path)` menjadi pemanggilan Route Handler internal (URL relatif `/api/...`), atau panggil service layer langsung dari Server Component. |

### 6.4 Perhatian khusus saat porting

1. **Envelope respons**: `client.ts` mengharapkan `{ data }` untuk stats; `lhp.ts`/`lhpMaster.ts`
   mengharapkan `{ data, pagination }`/`{ data, summary, … }`; `auth.ts` me-unwrap `{ data }`.
   Route Handler baru harus mengembalikan bentuk **yang sama** (atau ubah pemanggil bersamaan).
2. **Nama field camelCase vs snake_case**: auth memakai `full_name`/`role_name`/`created_at`
   (snake); produksi & LHP memakai camelCase. `UsersView`/`RolesView` meng-alias
   `created_at → createdAt` untuk filter tanggal `DataTable`. Jangan campur.
3. **Foreman scoping**: logika `foremanAreaOfRole` (area per role) menggating **data**
   (stats `module`, area LHP, master) — harus dipertahankan. `FOREMAN_GNM` tidak ada → GNM
   selalu management; foreman `DJG` diblokir dari laporan efisiensi.
4. **Auto-refresh 30s** hanya untuk `stats` — jangan diterapkan ke tabel (biaya query).
5. **Refresh 401 sekali + handler global**: dua jalur (`fetchJson` vs `authFetch`). Di Next.js
   dengan cookie httpOnly, mekanisme berubah — pastikan 401 memicu logout di semua jalur.
6. **`role_name === 'ADMIN'` / `'*'` bypass** ada di `hasPermission` **dan** di
   `LhpEfficiencyView`/master views (`unrestricted`). Pastikan guard server konsisten.
7. **TypeScript strict**: `verbatimModuleSyntax` (wajib `import type`), `noUnusedLocals`,
   `erasableSyntaxOnly` (tanpa enum/namespace). Pertahankan bila memindahkan kode apa adanya.
8. **`base: '/dashboard/'`** (Vite) → di Next.js gunakan `basePath: '/dashboard'` bila
   dipertahankan, atau ubah ke root dan sesuaikan tautan.
9. **Excel export** memakai SheetJS `writeFile` (trigger unduhan browser) — client-only.
10. **Chart.js** butuh `ChartJS.register(...)`; sudah dilakukan di dalam tiap komponen chart.
11. **Modal imperatif (`Dialog`)** mem-*mount* root React terpisah ke `document.body` —
    aman di client; hindari memanggilnya saat SSR.
12. **Label sidebar vs judul tab** berbeda konteks; jaga keduanya saat memindahkan.

---

## 7. Ringkasan

- **Jumlah view/halaman**: **12 file view** di `src/views/**` —
  `LoginView`, `OverviewView`, `ProductionModuleView`, `LhpReportsView`, `LhpView`,
  `LhpEfficiencyView`, `MasterKodeLhpView`, `MasterMesinAliasView`, `UsersView`,
  `RolesView`, plus `views/home/ManagementHome` dan `views/home/ForemanHome`.
  Karena `ProductionModuleView` generik dipakai 6× dan `LhpEfficiencyView` 4×,
  aplikasi merender **17 halaman/tab** (`TabId` di `src/tabs.ts`):
  `overview`, `ring1`–`ring3`, `djg`, `se`, `gnm`, `lhp`, `lhp-normal`,
  `lhp-eff-mesin`, `lhp-eff-operator`, `lhp-rekap-mesin`, `lhp-rekap-operator`,
  `master-kode-lhp`, `master-mesin-alias`, `users`, `roles`.
- **Jumlah endpoint yang dikonsumsi**: **46 definisi endpoint** dalam 4 modul API —
  15 auth (`/api/auth/*`), 19 produksi/dashboard (`/api/cs/produksi/*`),
  3 LHP (`/api/cs/produksi/lhp*`), 9 LHP master (`/api/cs/produksi/lhp/master/*`).
- **Path file yang ditulis**:
  `/c/Users/Celi/Documents/ngodonf/JFI-lhp/JFI-Backend/migrasi-nextjs/frontend/dashboard.md`

> Tidak ada kode sumber yang diubah. Dokumen ini adalah satu-satunya file baru yang dibuat.
