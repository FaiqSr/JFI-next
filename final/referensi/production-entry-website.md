# production-entry-website — Referensi Migrasi ke Next.js

> **Sumber kebenaran** untuk menulis ulang aplikasi **web entry operator produksi** JFI
> sebagai bagian dari satu aplikasi Next.js (lihat `migrasi-nextjs/README.md`).
>
> Dokumen ini disusun dari pembacaan langsung kode sumber di
> `production-entry-website/` (React 19 + Vite + TS + Tailwind). Semua path relatif
> terhadap root repo `production-entry-website/` kecuali dinyatakan lain.
>
> **Aturan:** dokumen ini mendeskripsikan **kode apa adanya** (actual code), bukan
> niat/desain historis. Di beberapa tempat `README.md` / `AGENTS.md` sudah *drift*
> dari kode (mis. versi `storageKey`, `useClock.ts` yang tidak ada, jumlah worksheet);
> perbedaannya dicatat eksplisit di [§7](#7-catatan-drift-dokumentasi) agar penulis
> ulang tidak terjebak.

---

## Daftar Isi

1. [Ringkasan Aplikasi](#1-ringkasan-aplikasi)
2. [Stack & Arsitektur](#2-stack--arsitektur)
3. [Auth, Token & Permission Gate](#3-auth-token--permission-gate)
4. [Daftar Endpoint yang Dikonsumsi](#4-daftar-endpoint-yang-dikonsumsi)
5. [Layout, Navigasi & Komponen](#5-layout-navigasi--komponen)
6. [Daftar Halaman](#6-daftar-halaman)
7. [Catatan Drift Dokumentasi](#7-catatan-drift-dokumentasi)
8. [Catatan Migrasi ke Next.js](#8-catatan-migrasi-ke-nextjs)
9. [Ringkasan](#9-ringkasan)

---

## 1. Ringkasan Aplikasi

**Production Entry Website** adalah SPA **frontend-only** (tanpa list/edit/update/delete)
untuk operator lantai produksi mencatat aktivitas kerja ke backend JFI. Aplikasi
menyediakan **lembar kerja (worksheet)** per area produksi; operator mengisi form lalu
meng-`POST` sebagai satu record baru.

- **Sifat input:** *flat data input* — tidak ada sesi tugas CS/SO. Operator langsung
  memilih worksheet dari home, `Operator Name` diisi otomatis dari akun, `SO Number`
  diketik manual.
- **Area produksi (worksheet):** Ring 1, Ring 2, Ring 3, Sealing Element (SE),
  Double Jacketed Gasket (DJG), dan Gasket Non Metal (GNM).
- **UI:** mobile-first, Bahasa Indonesia, kontras tinggi, target sentuh besar,
  angka monospace untuk waktu/kuantitas.
- **Resiliensi:** draft form disimpan otomatis ke `localStorage` sehingga tidak hilang
  saat tab ditutup.

---

## 2. Stack & Arsitektur

### 2.1 Teknologi (dari `package.json`, `vite.config.ts`, `tailwind.config.js`)

| Area | Teknologi | Versi (dari `package.json`) |
|---|---|---|
| Framework | Vite + React | `vite ^8.2.2`, `react ^19.2.8`, `react-dom ^19.2.8` |
| Bahasa | TypeScript | `~6.0.2` |
| Routing | react-router-dom | `^7.18.2` |
| Styling | Tailwind CSS | `^3.4.17` (PostCSS, bukan Vite plugin — `postcss.config.js` + `tailwind.config.js`) |
| Lint | ESLint + typescript-eslint | `eslint ^10.9.0`, `typescript-eslint ^8.67.0` |
| Test | Vitest | `^5.0.0` |
| Runtime prod | Docker multi-stage: Vite build → nginx | — |

> **Catatan penting:** README menyebut "Tailwind v4 (Vite plugin)" tetapi kode
> sebenarnya memakai **Tailwind v3** via PostCSS (`@tailwind base/components/utilities`
> di `src/index.css`, `postcss.config.js`, `tailwind.config.js` dengan `content` glob).
> Saat migrasi ke Next.js ikuti konfigurasi aktual ini.

Font dikustom di `tailwind.config.js`:
- `sans`: `"Segoe UI", system-ui, -apple-system, Roboto, sans-serif`
- `serif`: `Georgia, "Times New Roman", serif` (dipakai judul halaman & "Profil Saya")

### 2.2 Entry point & bootstrap

`index.html` → `#root`, `<title>Work Sheet</title>`, favicon `/favicon.svg`.

`src/main.tsx`:
```
StrictMode > BrowserRouter > App
```
Tidak ada provider lain (tidak ada Redux/Context/Query). State global hanya di `App.tsx`.

### 2.3 Struktur folder (`src/`)

```
src/
├── main.tsx                 # Bootstrap: StrictMode + BrowserRouter + App
├── App.tsx                  # Auth state, session validate, route definitions, jobDesc fetch
├── index.css                # Tailwind directives + komponen .card/.input-field/.btn-primary/.btn-danger
├── types.ts                 # Tipe payload API (RingPayload/SePayload/GnmPayload/DjgPayload)
├── constants/
│   └── options.ts           # SEMUA daftar opsi dropdown (single source of truth)
├── lib/
│   ├── base.ts              # API_BASE_URL dari VITE_API_BASE_URL
│   ├── tokenStore.ts        # Access/refresh token di localStorage
│   ├── auth.ts              # login/refresh/getMe/updateProfile + envelope parser
│   ├── http.ts              # authedFetch + single-flight refresh + event 401
│   ├── api.ts               # getMasterCatalog/getJobDescOptions/postData
│   ├── permission.ts        # ENTRY_PERMISSION + hasPermission
│   ├── routes.ts            # PROFILE_ROUTE + katalog WORKSHEETS
│   ├── notedHints.ts        # Hint "Tidak Ada Pilihan" → note field
│   └── http.test.ts         # Unit test authedFetch (vitest)
├── hooks/
│   └── useDraft.ts          # Draft persistence ke localStorage
├── utils/
│   └── time.ts              # nowHHMM/isValidTime/toHHMM/normalizeTimeInput
├── components/              # Primitif form + banner + action bar
│   ├── FormCard.tsx
│   ├── Field.tsx
│   ├── NumberField.tsx
│   ├── SelectField.tsx
│   ├── ShiftSelector.tsx
│   ├── TextAreaField.tsx
│   ├── TimeTracker.tsx
│   ├── ActionBar.tsx
│   ├── Banners.tsx          # SuccessBanner + ErrorBanner
│   └── PageHeader.tsx
└── pages/
    ├── LoginPage.tsx
    ├── Landing.tsx
    ├── ProfilePage.tsx
    ├── RingFormPage.tsx     # Reusable untuk Ring 1/2/3
    ├── SeFormPage.tsx
    ├── DjgFormPage.tsx
    └── GnmFormPage.tsx
```

> `README.md` menyebut `hooks/useClock.ts` (live clock). **File ini tidak ada** di
> kode aktual; waktu diambil one-shot lewat `nowHHMM()` di `TimeTracker`.

### 2.4 Routing (react-router-dom v7)

Router tunggal (`BrowserRouter`), semua route didefinisikan di `App.tsx` **setelah**
gate login lolos. Struktur:

```
<main class="mx-auto min-h-[100dvh] w-full bg-[#F9F9F9] px-4 pb-8 pt-4 sm:px-6 lg:px-8">
  <Routes>
    <Route path="/"          element={<Landing .../>} />
    <Route path="/profile"   element={<ProfilePage .../>} />      // PROFILE_ROUTE
    <Route path="/ring-1"    element={<RingFormPage .../>} />
    <Route path="/ring-2"    element={<RingFormPage .../>} />
    <Route path="/ring-3"    element={<RingFormPage .../>} />
    <Route path="/se"        element={<SeFormPage .../>} />
    <Route path="/djg"       element={<DjgFormPage .../>} />
    <Route path="/gnm"       element={<GnmFormPage .../>} />
    <Route path="*"          element={<Navigate to="/" replace />} />
  </Routes>
</main>
```

**Daftar route persis:**

| Path | Komponen | Catatan |
|---|---|---|
| `/` | `Landing` | Home katalog worksheet |
| `/profile` | `ProfilePage` | `PROFILE_ROUTE` dari `lib/routes.ts` |
| `/ring-1` | `RingFormPage` (variant `ring-1`) | |
| `/ring-2` | `RingFormPage` (variant `ring-2`) | |
| `/ring-3` | `RingFormPage` (variant `ring-3`) | |
| `/se` | `SeFormPage` | |
| `/djg` | `DjgFormPage` | |
| `/gnm` | `GnmFormPage` | |
| `*` | `Navigate to="/"` | Fallback SPA |

Saat `auth.status === 'loading'` atau `loggedOut`, **Routes tidak dirender** — App
mengganti seluruh `<main>` dengan layar "Memuat sesi..." atau `LoginPage`.

### 2.5 Katalog worksheet (`src/lib/routes.ts`)

```ts
export const PROFILE_ROUTE = '/profile'

type WorksheetVariant = 'ring-1' | 'ring-2' | 'ring-3' | 'se' | 'djg' | 'gnm'

interface WorksheetDef {
  variant: WorksheetVariant
  label: string   // judul kartu & header form
  badge: string   // badge pendek di kartu home
  route: string
}

export const WORKSHEETS: readonly WorksheetDef[] = [
  { variant: 'ring-1', label: 'Ring 1',                  badge: 'R1',  route: '/ring-1' },
  { variant: 'ring-2', label: 'Ring 2',                  badge: 'R2',  route: '/ring-2' },
  { variant: 'ring-3', label: 'Ring 3',                  badge: 'R3',  route: '/ring-3' },
  { variant: 'se',     label: 'Sealing Element',         badge: 'SE',  route: '/se'     },
  { variant: 'djg',    label: 'Double Jacketed Gasket',  badge: 'DJG', route: '/djg'    },
  { variant: 'gnm',    label: 'Gasket Non Metal',        badge: 'GNM', route: '/gnm'    },
]
```

`Landing` merender `WORKSHEETS` (6 kartu) + 1 kartu `PROFILE_ROUTE`. Komentar header
file menyebut "five worksheets" tetapi array berisi **enam** (GNM sudah ditambahkan).

### 2.6 Build & konfigurasi

Scripts (`package.json`):
```
npm run dev      # vite (dev server, port 5173, HMR)
npm run build    # tsc -b && vite build  -> dist/
npm run lint     # eslint .
npm run test     # vitest run
npm run preview  # vite preview
```

`vite.config.ts`: `plugins: [react()]`, `server.port = 5173`, `base = '/'`.

`tsconfig.app.json`: **tanpa `strict`**, tetapi **`verbatimModuleSyntax` aktif**
→ wajib `import type` untuk import tipe.

Deployment (Dockerfile multi-stage):
- Stage builder `node:20-alpine`, `ARG VITE_API_BASE_URL` → `ENV` sebelum `npm run build`
  (Vite meng-inline env saat build).
- Stage runtime `nginx:alpine`, listen **port 5173**, salin `dist/` → `/usr/share/nginx/html`.
- `default.conf`: `/index.html` → `no-cache, must-revalidate`; `/assets/*` → `immutable`
  dan `try_files $uri =404` (asset hilang harus 404, bukan HTML); fallback SPA
  `try_files $uri $uri/ /index.html`.

### 2.7 Environment — `VITE_API_BASE_URL`

`src/lib/base.ts`:
```ts
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'https://jfi.faiqsr.my.id/'
```

- Jika tidak diset → fallback `https://jfi.faiqsr.my.id/` (**dengan trailing slash**).
- Nilai di-inline **saat build time** (prefix `VITE_`), jadi harus diset sebelum
  `npm run build`; di Docker via `--build-arg VITE_API_BASE_URL=...`.
- Nilai harus berupa **origin** yang melayani `/api/auth` dan `/api/cs` (satu base
  untuk dua backend sibling: auth-backend + csServices).
- Contoh dev: `VITE_API_BASE_URL=http://localhost:3000`; prod di balik reverse proxy:
  `/api/produksi`.
- **Nuance:** semua URL dibentuk `${API_BASE_URL}/api/...`. Karena default berakhir
  `/`, fallback menghasilkan `//api/...` (double slash). Saat migrasi, normalisasi
  base URL (strip trailing slash) atau gunakan base tanpa trailing slash.

---

## 3. Auth, Token & Permission Gate

### 3.1 Penyimpanan token (`src/lib/tokenStore.ts`)

Token disimpan di **`localStorage`** (bukan cookie HttpOnly):

| Key `localStorage` | Isi |
|---|---|
| `jfi_entry_access_token` | access token (JWT) |
| `jfi_entry_refresh_token` | refresh token |

API `tokenStore`: `getAccessToken()`, `getRefreshToken()`, `setTokens(access, refresh)`,
`setAccessToken(access)`, `clear()` (hapus keduanya).

### 3.2 Endpoint auth (`src/lib/auth.ts`)

Base: `${API_BASE_URL}/api/auth`. Dua jalur fetch:

- `authFetch<T>(endpoint, options)` — **tanpa** token (untuk login & refresh).
  Selalu set `Content-Type: application/json`. Gagal koneksi → `throw Error('Tidak
  dapat terhubung ke server. Cek koneksi.')`.
- `authedAuthFetch<T>(endpoint, options)` — memakai `authedFetch` (Bearer + auto-refresh
  401). Jika `authedFetch` mengembalikan `null` → `throw Error('Sesi berakhir. Silakan
  masuk kembali.')`.

Parser respons `parseEnvelope<T>`: body berbentuk `{ status: number, data: T }`.
- `!res.ok` → `throw Error(body.message ?? 'Gagal (HTTP <status>)')`
- body tidak punya `data` → `throw Error('Respons server tidak valid')`
- sukses → kembalikan `body.data`.

Fungsi publik:

| Fungsi | Method & path | Body | Return |
|---|---|---|---|
| `login(username, password)` | `POST /api/auth/user/login` | `{ username, password }` | `{ accessToken, refreshToken }` |
| `refresh(refreshToken)` | `POST /api/auth/user/now/refresh` | `{ refreshToken }` | `{ accessToken }` |
| `getMe()` | `GET /api/auth/user/now` (authed) | — | `AuthUser` |
| `updateProfile(patch)` | `PATCH /api/auth/user/now` (authed) | `{ full_name?, password? }` | `AuthUser` |

Tipe `AuthUser`:
```ts
interface AuthUser {
  id: number
  username: string
  full_name: string
  role_id: number
  role_name: 'ADMIN' | 'OPERATOR' | 'FOREMAN' | 'GENERAL_MANAGER'
           | 'GUDANG' | 'OPERATION_MANAGER'
  permissions: string[]
  created_at?: string
  updated_at?: string
}
```

`updateProfile` dipakai `ProfilePage`: minimal salah satu `full_name`/`password`.

### 3.3 `authedFetch` & single-flight refresh (`src/lib/http.ts`)

```
export const UNAUTHORIZED_EVENT = 'jfi-entry:unauthorized'
```

Algoritma `authedFetch(url, init)`:
1. Ambil access token dari `tokenStore`. Jika kosong → **return `null`** (tanpa memanggil API).
2. Kirim `fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })`.
3. Jika status **bukan 401** → return response.
4. Jika 401 → `refreshOnce()`:
   - **Single-flight**: satu `Promise` refresh di-share untuk semua pemanggil yang
     kena 401 bersamaan (module-level `inFlightRefresh`).
   - Ambil refresh token; jika tidak ada → `null`. Panggil `refresh(refreshToken)`
     → `tokenStore.setAccessToken(accessToken)` → kembalikan token baru. Gagal → `null`.
   - Refresh token **tidak dirotasi** backend (hanya access token baru) sehingga
     aman di-share antar pemanggil concurrent.
5. Retry request dengan token baru. Jika masih **401** → `endSession()`:
   `tokenStore.clear()` + `window.dispatchEvent(new Event('jfi-entry:unauthorized'))`.
6. Return response (atau 401).

**Penanganan 401 di shell:** `App.tsx` memasang listener `window.addEventListener('jfi-entry:unauthorized', logout)`. Jadi 401 dari submit data mana pun otomatis mengakhiri sesi dan kembali ke layar login.

> **Catatan migrasi:** JWT di `localStorage` adalah temuan keamanan (lihat
> `.opencode/fix-brief.md`); perbaikan yang benar adalah redesign cookie HttpOnly
> lintas-repo (di luar scope). Di Next.js pertimbangkan httpOnly cookie + Route Handler.

### 3.4 Alur sesi di `App.tsx`

State:
```ts
type AuthState =
  | { status: 'loading';   user: null }
  | { status: 'loggedOut'; user: null }
  | { status: 'loggedIn';  user: AuthUser }
```
Inisialisasi: jika `tokenStore.getAccessToken()` ada → `loading`, else `loggedOut`.

- **Validasi sesi saat mount** (`useEffect`): jika ada access token → `getMe()`
  (sudah mencoba 1x refresh). Jika sukses tapi `!canUseEntry(user)` → `tokenStore.clear()`,
  set `loginError = ENTRY_DENIED_MESSAGE`, `loggedOut`. Jika `getMe` gagal → clear + `loggedOut`.
- **Listener 401** (lihat §3.3) → `logout()`.
- **Fetch Job Description dinamis**: setelah `loggedIn`, `Promise.all` memanggil
  `getJobDescOptions(area)` untuk `['RING_1','RING_2','RING_3','SE']` → simpan ke
  `jobDescByArea`. Gagal/kosong → tetap `{}`, tiap area pakai konstanta statis.
- **Login handler**: `login()` → `tokenStore.setTokens()` → `getMe()` → cek permission
  → `loggedIn`. Tanpa izin → clear + `throw Error(ENTRY_DENIED_MESSAGE)`.
- **`buildJobDescOptions(list, fallback)`**: jika list API kosong → pakai `fallback`
  (konstanta statis); jika ada → `[{label:'Tidak Ada Pilihan', value:'Tidak Ada Pilihan'},
  ...list.map(v => ({label:v, value:v}))]`. `NONE_OPTION` **selalu** jadi opsi pertama
  (validasi & hints bergantung pada string persisnya).
- **`handleUserUpdated(user)`**: perbarui `auth.user` (dipakai `ProfilePage` setelah edit).

`ENTRY_DENIED_MESSAGE = 'Akun ini tidak memiliki izin akses ke aplikasi pencatatan produksi.'`

### 3.5 Permission gate (`src/lib/permission.ts`)

```ts
export const ENTRY_PERMISSION = 'production:entry:access'

export function hasPermission(user, code): boolean {
  if (!user) return false
  return user.role_name === 'ADMIN'
      || user.permissions?.includes('*')
      || user.permissions?.includes(code)
}
```

- `canUseEntry(user) = hasPermission(user, ENTRY_PERMISSION)`.
- Dicek **dua kali**: saat login (`handleLogin`) dan saat validasi sesi boot.
- Bypass: `role_name === 'ADMIN'`, `permissions` berisi `'*'`, atau berisi kode.
- Kode permission di-seed di auth-backend, **tidak pernah** di frontend.
- Gerbang bersifat **client-side**; server tetap penjaga sebenarnya.

> **Catatan:** `migrasi-nextjs/README.md` menyebut kode `production:entry:create`;
> kode aktual di app ini adalah **`production:entry:access`**. Verifikasi kode yang
> benar di auth-backend saat migrasi.

---

## 4. Daftar Endpoint yang Dikonsumsi

Semua URL = `${API_BASE_URL}` + path. `API_BASE_URL` default `https://jfi.faiqsr.my.id/`
(lihat §2.7). Total **12 endpoint** dari 3 file (`api.ts`, `auth.ts`, `http.ts`).

### 4.1 Ringkasan

| # | Method | Path | File sumber | Authed? | Halaman pemakai |
|---|---|---|---|---|---|
| 1 | POST | `/api/auth/user/login` | `auth.ts` | Tidak | LoginPage (via App) |
| 2 | POST | `/api/auth/user/now/refresh` | `auth.ts`/`http.ts` | Tidak | semua (auto-refresh 401) |
| 3 | GET | `/api/auth/user/now` | `auth.ts` | Ya | App (boot/login), ProfilePage |
| 4 | PATCH | `/api/auth/user/now` | `auth.ts` | Ya | ProfilePage |
| 5 | GET | `/api/cs/produksi/lhp/master-catalog?area=` | `api.ts` | Ya | RingFormPage, SeFormPage |
| 6 | GET | `/api/cs/produksi/lhp/master/jobdesc-options?area=` | `api.ts` | Ya | App (boot, RING_1/2/3/SE) |
| 7 | POST | `/api/cs/produksi/ring-satu` | `api.ts` | Ya | RingFormPage (ring-1) |
| 8 | POST | `/api/cs/produksi/ring-dua` | `api.ts` | Ya | RingFormPage (ring-2) |
| 9 | POST | `/api/cs/produksi/ring-tiga` | `api.ts` | Ya | RingFormPage (ring-3) |
| 10 | POST | `/api/cs/produksi/se` | `api.ts` | Ya | SeFormPage |
| 11 | POST | `/api/cs/produksi/djg` | `api.ts` | Ya | DjgFormPage |
| 12 | POST | `/api/cs/produksi/gnm` | `api.ts` | Ya | GnmFormPage |

### 4.2 Auth endpoints (`src/lib/auth.ts`)

**1. `POST /api/auth/user/login`**
- Auth: tidak (memakai `authFetch`).
- Header: `Content-Type: application/json`.
- Body: `{ "username": string, "password": string }`
- Response sukses (envelope): `{ status, data: { accessToken: string, refreshToken: string } }`

**2. `POST /api/auth/user/now/refresh`**
- Auth: tidak.
- Body: `{ "refreshToken": string }`
- Response sukses: `{ status, data: { accessToken: string } }` (refresh token tidak dirotasi).
- Dipanggil oleh `refreshOnce()` di `http.ts` saat ada 401.

**3. `GET /api/auth/user/now`**
- Auth: ya (`authedAuthFetch` → `authedFetch`, Bearer).
- Query/body: —
- Response sukses: `{ status, data: AuthUser }`

**4. `PATCH /api/auth/user/now`**
- Auth: ya.
- Header: `Content-Type: application/json`.
- Body: `{ "full_name"?: string, "password"?: string }` (minimal salah satu wajib).
- Response sukses: `{ status, data: AuthUser }` (PublicUser terbarui).

### 4.3 Master/catalog endpoints (`src/lib/api.ts`)

**5. `GET /api/cs/produksi/lhp/master-catalog?area=<AREA>`**
- Auth: ya (`authedFetch`).
- Query param: `area` ∈ `'RING_1' | 'RING_2' | 'RING_3' | 'SE'`.
- Response sukses:
  ```ts
  {
    area: 'RING_1' | 'RING_2' | 'RING_3' | 'SE',
    machines: { namaMc: string, sizes: string[] }[]
  }
  ```
- `getMasterCatalog()` mengembalikan `null` saat gagal/kosong. Dipakai **hanya untuk
  autocomplete `Size`**: `machineSizes = catalog.find(m => m.namaMc === jobDescription)?.sizes ?? []`.
- Pemakai: `RingFormPage` (area sesuai variant: ring-1→`RING_1`, ring-2→`RING_2`,
  ring-3→`RING_3`), `SeFormPage` (`SE`).

**6. `GET /api/cs/produksi/lhp/master/jobdesc-options?area=<AREA>`**
- Auth: ya.
- Query param: `area` ∈ `'RING_1' | 'RING_2' | 'RING_3' | 'SE'`.
- Response sukses: `{ data: string[] }` (distinct `jobdesc_norm` dari master `cs_mesin_alias`).
- `getJobDescOptions()` mengembalikan `null` saat gagal/kosong → pemanggil pakai fallback statis.
- Pemakai: `App.tsx` saat `loggedIn`, untuk `RING_1/2/3/SE`. Hasil dipakai membangun
  opsi `Job Description` di Ring 1/2/3 & SE. **DJG & GNM tidak memakai endpoint ini**
  (Job Description-nya statis dari `constants/options.ts`).

### 4.4 Submit endpoints (`src/lib/api.ts` → `postData`)

`postData<T>(endpoint, payload)`:
- URL = `${API_BASE_URL}/api/cs/produksi/${endpoint}`.
- Method `POST`, header `Content-Type: application/json`, body `JSON.stringify(payload)`.
- Pakai `authedFetch`. Return `PostResult`:
  ```ts
  type PostResult =
    | { ok: true;  message: string }
    | { ok: false; error: string; details?: string; unauthorized?: boolean }
  ```
- Penanganan error:
  - `authedFetch` throw → `{ ok:false, error:'Tidak dapat terhubung ke server. Cek koneksi.' }`
  - `res === null` (tanpa token) → `{ ok:false, error:'Sesi berakhir. Silakan masuk kembali.', unauthorized:true }`
  - `401` → `{ ok:false, error: body?.message ?? 'Sesi berakhir...', unauthorized:true }`
  - `403` → `{ ok:false, error: body?.message ?? 'Akun Anda tidak berhak mengisi data ini.' }`
  - `res.ok` → `{ ok:true, message: body?.message ?? 'Data berhasil disimpan' }`
  - `400` + `body.errors[]` → `{ ok:false, error: body.message ?? 'Validasi gagal', details: errors.map(e=>e.message).join('; ') }`
  - lainnya → `{ ok:false, error: body?.message ?? 'Gagal menyimpan (HTTP <status>)' }`
- Bentuk body error backend: `{ message?: string, errors?: { field?: string, message?: string }[] }`.

Endpoint submit: `ring-satu`, `ring-dua`, `ring-tiga`, `se`, `djg`, `gnm` (lihat payload per area di bawah).

---

### 4.5 BODY PAYLOAD lengkap per area

Payload dibangun di masing-masing page (fungsi `buildPayload`) lalu divalidasi
(fungsi `validate`). Tipe TS ada di `src/types.ts`. Konvensi umum:
- `timeStart`/`timeEnd` selalu dikirim sebagai `HH:MM` via `toHHMM(state.x)`.
- Field `|| null` artinya dikirim `null` bila string kosong (termasuk `NONE_OPTION`? —
  **tidak**, lihat catatan di bawah).
- `shift` dikirim sebagai `number` (`Number(state.shift)`) atau `null`.
- Angka aktivitas (`gantiOrderA`…`checkingF`) dikirim apa adanya (`number | null`).

> **Catatan penting soal `NONE_OPTION`:** nilai sentinel `"Tidak Ada Pilihan"` adalah
> string non-kosong, sehingga field select yang bernilai `NONE_OPTION` **tetap dikirim**
> sebagai string `"Tidak Ada Pilihan"` (bukan `null`), kecuali ada logika eksplisit.
> `|| null` hanya mengubah string kosong (`''`) jadi `null`. Validasi memaksa field
> note diisi bila select = `NONE_OPTION`.

#### 4.5.1 Ring 1 / Ring 2 / Ring 3 → `POST /api/cs/produksi/ring-satu|ring-dua|ring-tiga`

Tipe `RingPayload` (semua page Ring memakai ini; `endpoint` berbeda per route):

| Field | Tipe | Wajib (validasi klien) | Sumber nilai |
|---|---|---|---|
| `jobDescription` | `string` | **Ya** (select; bisa `NONE_OPTION`) | `state.jobDescription` |
| `notedJobdesc` | `string \| null` | Ya **jika** `jobDescription === NONE_OPTION` | `state.notedJobdesc.trim() \|\| null` |
| `materialNoted` | `string \| null` | Ya **jika** `productName===NONE` **atau** `materialType===NONE` | `state.materialNoted.trim() \|\| null` |
| `soNo` | `string` | **Ya** | `state.soNo.trim()` |
| `materialType` | `string` | **Ya** (select) | `state.materialType` |
| `productName` | `string` | **Ya** (select) | `state.productName` |
| `size` | `string` | **Ya** | `state.size.trim()` |
| `class` | `string` | **Ya** | `state.class.trim()` |
| `thickness` | `string \| null` | Tidak | `state.thickness \|\| null` |
| `notedSizeOdId` | `string \| null` | Ya **jika** `thickness === NONE_OPTION` | `state.notedSizeOdId.trim() \|\| null` |
| `timeStart` | `string` (`HH:MM`) | **Ya** (format valid) | `toHHMM(state.timeStart)` |
| `timeEnd` | `string` (`HH:MM`) | **Ya** (format valid) | `toHHMM(state.timeEnd)` |
| `gantiOrderA` | `number \| null` | Tidak | `state.gantiOrderA` |
| `repairB` | `number \| null` | Tidak | `state.repairB` |
| `materialTungguC` | `number \| null` | Tidak | `state.materialTungguC` |
| `operatorD` | `number \| null` | Tidak | `state.operatorD` |
| `maintenanceE` | `number \| null` | Tidak | `state.maintenanceE` |
| `checkingF` | `number \| null` | Tidak | `state.checkingF` |
| `finishGoodFG` | `number \| null` | Tidak (default 0) | `state.finishGoodFG` |
| `shift` | `number \| null` | **Ya** (pilih shift) | `state.shift ? Number(state.shift) : null` |
| `timeNote` | `string \| null` | Tidak | `state.timeNote.trim() \|\| null` |

#### 4.5.2 Sealing Element → `POST /api/cs/produksi/se`

Tipe `SePayload`:

| Field | Tipe | Wajib (validasi klien) | Sumber nilai |
|---|---|---|---|
| `soNo` | `string` | **Ya** | `state.soNo.trim()` |
| `jobDescription` | `string` | **Ya** (select) | `state.jobDescription` |
| `size` | `string` | **Ya** | `state.size.trim()` |
| `class` | `string` | **Ya** | `state.class.trim()` |
| `hoop` | `string \| null` | Tidak* | `state.hoop \|\| null` |
| `filler` | `string \| null` | Tidak* | `state.filler \|\| null` |
| `innerRing` | `string \| null` | Tidak* | `state.innerRing \|\| null` |
| `outerRing` | `string \| null` | Tidak* | `state.outerRing \|\| null` |
| `thickness` | `string \| null` | Tidak* | `state.thickness \|\| null` |
| `notedMaterial` | `string \| null` | Ya **jika** salah satu `hoop/filler/innerRing/outerRing/thickness === NONE_OPTION` | `state.notedMaterial.trim() \|\| null` |
| `notedSizeOdId` | `string \| null` | Tidak | `state.notedSizeOdId.trim() \|\| null` |
| `notedJobdesc` | `string \| null` | Ya **jika** `jobDescription === NONE_OPTION` | `state.notedJobdesc.trim() \|\| null` |
| `timeStart` | `string` | **Ya** | `toHHMM(state.timeStart)` |
| `timeEnd` | `string` | **Ya** | `toHHMM(state.timeEnd)` |
| `gantiOrderA` | `number \| null` | Tidak | `state.gantiOrderA` |
| `repairB` | `number \| null` | Tidak | `state.repairB` |
| `materialTungguC` | `number \| null` | Tidak | `state.materialTungguC` |
| `operatorD` | `number \| null` | Tidak | `state.operatorD` |
| `maintenanceE` | `number \| null` | Tidak | `state.maintenanceE` |
| `checkingF` | `number \| null` | Tidak | `state.checkingF` |
| `finishGoodFG` | `number \| null` | Tidak (default 0) | `state.finishGoodFG` |
| `shift` | `number \| null` | **Ya** | `state.shift ? Number(state.shift) : null` |
| `timeNote` | `string \| null` | Tidak | `state.timeNote.trim() \|\| null` |

\* HOOP/FILLER/IR/OR/Thickness **tidak** ditandai `required` di UI dan tidak dicek
kosong; namun nilai `NONE_OPTION` pada salah satunya **memaksa** `notedMaterial` diisi.

#### 4.5.3 Gasket Non Metal → `POST /api/cs/produksi/gnm`

Tipe `GnmPayload`:

| Field | Tipe | Wajib (validasi klien) | Sumber nilai |
|---|---|---|---|
| `soNo` | `string` | **Ya** | `state.soNo.trim()` |
| `jobDescription` | `string` | **Ya** (select) | `state.jobDescription` |
| `size` | `string` | **Ya** | `state.size.trim()` |
| `class` | `string` | **Ya** | `state.class.trim()` |
| `type1` | `string \| null` | Tidak* | `state.type1 \|\| null` |
| `type2` | `string \| null` | Tidak* | `state.type2 \|\| null` |
| `thickness` | `string \| null` | Tidak* | `state.thickness \|\| null` |
| `materialNoted` | `string \| null` | Tidak | `state.materialNoted.trim() \|\| null` |
| `notedJobdesc` | `string \| null` | Ya **jika** `jobDescription === NONE_OPTION` | `state.notedJobdesc.trim() \|\| null` |
| `notedSizeOdId` | `string \| null` | Ya **jika** `type1/type2/thickness === NONE_OPTION` | `state.notedSizeOdId.trim() \|\| null` |
| `timeStart` | `string` | **Ya** | `toHHMM(state.timeStart)` |
| `timeEnd` | `string` | **Ya** | `toHHMM(state.timeEnd)` |
| `gantiOrderA` | `number \| null` | Tidak | `state.gantiOrderA` |
| `repairB` | `number \| null` | Tidak | `state.repairB` |
| `materialTungguC` | `number \| null` | Tidak | `state.materialTungguC` |
| `operatorD` | `number \| null` | Tidak | `state.operatorD` |
| `maintenanceE` | `number \| null` | Tidak | `state.maintenanceE` |
| `checkingF` | `number \| null` | Tidak | `state.checkingF` |
| `finishGoodFG` | `number \| null` | Tidak (default 0) | `state.finishGoodFG` |
| `shift` | `number \| null` | **Ya** | `state.shift ? Number(state.shift) : null` |
| `timeNote` | `string \| null` | Tidak | `state.timeNote.trim() \|\| null` |

\* `type1/type2/thickness` tidak `required` di UI; nilai `NONE_OPTION` memaksa `notedSizeOdId`.

#### 4.5.4 Double Jacketed Gasket → `POST /api/cs/produksi/djg`

Tipe `DjgPayload` (perhatikan: **tidak ada `shift`**, kuantitas `fg` + `rework`):

| Field | Tipe | Wajib (validasi klien) | Sumber nilai |
|---|---|---|---|
| `productName` | `string` | **Ya** | `state.productName.trim()` |
| `soNo` | `string` | **Ya** | `state.soNo.trim()` |
| `jobDescription` | `string` | **Ya** (select) | `state.jobDescription` |
| `typeProduct` | `string` | **Ya** (select) | `state.typeProduct` |
| `innerDiameter` | `string \| null` | Tidak | `state.innerDiameter.trim() \|\| null` |
| `outerDiameter` | `string \| null` | Tidak | `state.outerDiameter.trim() \|\| null` |
| `thickness` | `string \| null` | Tidak* | `state.thickness \|\| null` |
| `timeStart` | `string` | **Ya** | `toHHMM(state.timeStart)` |
| `timeEnd` | `string` | **Ya** | `toHHMM(state.timeEnd)` |
| `fg` | `number \| null` | Tidak (default 0) | `state.fg` |
| `rework` | `number \| null` | Tidak (default 0) | `state.rework` |
| `metal` | `string \| null` | Tidak** | `state.metal \|\| null` |
| `filler` | `string \| null` | Tidak** | `state.filler \|\| null` |
| `notedJobdesc` | `string \| null` | Ya **jika** `jobDescription === NONE_OPTION` | `state.notedJobdesc.trim() \|\| null` |
| `notedSizeOdId` | `string \| null` | Ya **jika** `typeProduct===NONE` **atau** `thickness===NONE` | `state.notedSizeOdId.trim() \|\| null` |
| `materialNoted` | `string \| null` | Ya **jika** `metal===NONE` **atau** `filler===NONE` | `state.materialNoted.trim() \|\| null` |
| `timeNote` | `string \| null` | Tidak | `state.timeNote.trim() \|\| null` |

\* `thickness` tidak `required`; `NONE_OPTION` pada `typeProduct`/`thickness` memaksa `notedSizeOdId`.
\*\* `metal`/`filler` tidak `required`; `NONE_OPTION` pada keduanya memaksa `materialNoted`.

---

## 5. Layout, Navigasi & Komponen

### 5.1 Struktur root `App`

Saat `loggedIn`, App merender **satu wrapper**:

```
<main class="mx-auto min-h-[100dvh] w-full bg-[#F9F9F9] px-4 pb-8 pt-4 sm:px-6 lg:px-8">
  <Routes> ... </Routes>
</main>
```

Tidak ada header global / navbar global. Setiap halaman mengelola header-nya sendiri
(`PageHeader` untuk form; blok nama+tombol "Keluar" untuk `Landing`/`ProfilePage`).
Background `#F9F9F9` (off-white), teks default `zinc-900`.

Saat `loading`: `<main class="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center ...">Memuat sesi...</main>`.
Saat `loggedOut`: `<main class="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center ..."> <LoginPage/> </main>`.

### 5.2 Landing (home / katalog worksheet)

`src/pages/Landing.tsx` — lebar `max-w-md`, kolom vertikal:
1. **Bar akun** (bila `user` & `onLogout`): pill nama `user.full_name` + tombol **Keluar** (bg `zinc-900`).
2. **Logo** (`/assets/logo.png`, `h-50 w-50`).
3. Pill badge **"Work Sheet"**.
4. Divider horizontal dengan titik aksen `amber-400`.
5. **`<nav>`**: 6 kartu `WORKSHEETS` (label + badge), lalu kartu **"Profil Saya"** (badge "Akun")
   → `PROFILE_ROUTE`. Tiap kartu `<Link>` (styling `.card`).

Klik worksheet → navigasi langsung ke route form (tidak ada langkah pemilihan tugas).

### 5.3 Komponen form (primitif)

| Komponen | Peran | Detail |
|---|---|---|
| `FormCard` | Kartu seksi form | `<section class="card">`, judul `h2`, isi grid **2 kolom** (`grid-cols-2 gap-3`) |
| `Field` | Input teks (+autocomplete) | Props: `label, value, onChange?, required?, error?, hint?, placeholder?, fullWidth?, readOnly?, note?, suggestions?`. `fullWidth` → `col-span-2`. `readOnly` → label "terkunci" + bg `slate-100`. `suggestions` → combobox dengan listbox terfilter (`toLowerCase().includes`), role ARIA `combobox`/`listbox`/`option` |
| `NumberField` | Input angka ≥ 0 | `type=number inputMode=numeric min=0`, `font-mono text-right`; `''`→`null`, else `Math.max(0, Math.floor(Number(v)))`. Opsional `unit` (mis. "menit") di kanan |
| `SelectField` | Dropdown | `<select>` dari `Option[]` (`{label, value}`); `required?`, `error?`, `hint?`, `fullWidth?`, `disabled?`. Style `appearance-none bg-[#FAFAFA]` |
| `ShiftSelector` | Chip shift (segmented) | Baris tombol full-width (`flex gap-2`, `flex-1`); klik chip aktif → batal (`onChange('')`). `col-span-2` |
| `TextAreaField` | Textarea | `rows` default 2, `resize-y`, `fullWidth?`, `required?`, `hint?` |
| `TimeTracker` | Waktu start/stop | Dua input `HH:MM` (maxLength 5, `normalizeTimeInput`) + tombol capture. Stage: `start` (belum ada timeStart) → tombol **START**; `stop` (ada start, belum end) → **STOP** (`btn-danger`); `end` (keduanya terisi) → tombol disabled. Capture pakai `nowHHMM()`. `col-span-2` |
| `ActionBar` | Tombol aksi bawah | Baris: **Back** (`navigate('/')`) + **Save** (`onSave`, disabled saat `saving`, label "Saving..."); baris bawah: **Clear** (`btn-danger`) |
| `Banners` | Banner status | `SuccessBanner({message})` hijau; `ErrorBanner({message, details?})` merah + baris detail kecil |
| `PageHeader` | Header halaman form | Judul serif `text-2xl`; subtitle default *"Fill in the required information, product details, and production quantities."* |

Styling komponen global di `src/index.css`:
- `.card` → `rounded-2xl bg-white p-4 shadow-[0_4px_12px_rgba(0,0,0,0.05)] sm:p-5`
- `.input-field` → border `slate-200`, bg `#FAFAFA`, radius lg, fokus border/ring `zinc-900`
- `.btn-primary` → bg black, teks putih, radius xl, disabled `opacity-60`
- `.btn-danger` → bg `#D30000` (hover `#a50000`)

### 5.4 Draft autosave (`src/hooks/useDraft.ts`)

`useDraft<T extends object>(key, initial)` → `{ state, update, reset }`:
- **Init**: baca `localStorage[key]`; jika JSON objek valid → `{ ...initial, ...parsed }`
  (merge, toleran field baru/hilang); korup → `initial`.
- **Persist**: `useEffect` menulis `localStorage[key] = JSON.stringify(state)` — **hanya
  setelah interaksi pertama** (guard `dirty.current` + `mounted.current`), sehingga
  mount pertama tidak menulis ulang.
- **`update(patch)`**: set `dirty = true`, `setState(prev => ({...prev, ...patch}))`.
- **`reset()`**: hapus `localStorage[key]`, `dirty = false`, `setState(initial)`.

Storage key aktual (dari kode, **bukan** dari AGENTS.md yang masih v4/v3):

| Halaman | `storageKey` |
|---|---|
| Ring 1 | `jfi.entry.ring1.v5` |
| Ring 2 | `jfi.entry.ring2.v5` |
| Ring 3 | `jfi.entry.ring3.v5` |
| SE | `jfi.entry.se.v4` |
| DJG | `jfi.entry.djg.v2` |
| GNM | `jfi.entry.gnm.v1` |

**Aturan:** bump suffix versi saat bentuk draft berubah. Draft dipertahankan saat
validasi gagal / submit error; dihapus (`reset()`) saat submit sukses dan saat Clear.

### 5.5 Smart hints (`src/lib/notedHints.ts`)

Fungsi mengembalikan `{ notedJobdesc?, materialNoted?, notedSizeOdId? }` bila select
bernilai `NONE_OPTION` (`"Tidak Ada Pilihan"`), memaksa field note pasangannya:

| Fungsi | Pemicu `NONE_OPTION` | Hint → field |
|---|---|---|
| `ringNotedHints` | `jobDescription` | `notedJobdesc` |
| | `productName` **atau** `materialType` | `materialNoted` |
| | `thickness` | `notedSizeOdId` |
| `seNotedHints` | `jobDescription` | `notedJobdesc` |
| | salah satu `hoop/filler/innerRing/outerRing/thickness` | `materialNoted` |
| `djgNotedHints` | `jobDescription` | `notedJobdesc` |
| | `typeProduct` **atau** `thickness` | `notedSizeOdId` |
| | `metal` **atau** `filler` | `materialNoted` |
| `gnmNotedHints` | `jobDescription` | `notedJobdesc` |
| | `type1` **atau** `type2` **atau** `thickness` | `notedSizeOdId` |

Hint ditampilkan di `SelectField` (`hint`) dan di field note (`hint` + `required`).

### 5.6 Utilitas waktu (`src/utils/time.ts`)

| Fungsi | Perilaku |
|---|---|
| `nowHHMM()` | Waktu lokal saat ini → `"HH:MM"` (zero-pad) |
| `isValidTime(v)` | Regex `/^(?:[01]?\d|2[0-3])[:.][0-5]\d$/` (menerima `:` atau `.`) |
| `toHHMM(v)` | Normalisasi ke `HH:MM` (ganti `.`→`:`, zero-pad jam & menit) |
| `normalizeTimeInput(v)` | Sanitasi input manual: ambil digit (max 4), sisipkan `:` setelah 2 digit (`0700`→`07:00`) |

### 5.7 Alur operator (end-to-end)

```
[LoginPage]
  isi username + password → onLogin()
    → login() → tokenStore.setTokens()
    → getMe() → cek hasPermission(production:entry:access)
      → gagal: tampilkan notice (ENTRY_DENIED_MESSAGE) di LoginPage
      → sukses: auth = loggedIn
        → App fetch jobdesc-options (RING_1/2/3/SE) di background
[Landing]  ← route "/"
  lihat bar akun (nama + Keluar)
  pilih kartu worksheet → navigate ke /ring-1 | /ring-2 | /ring-3 | /se | /djg | /gnm
[Form worksheet]
  Operator Name (readOnly, dari user.full_name)
  isi SO Number, Job Description, produk/material, dsb.
    → setiap perubahan: useDraft persist ke localStorage
    → select = "Tidak Ada Pilihan": hint muncul, note wajib diisi
  TimeTracker: START → STOP (capture HH:MM)
  (opsional) isi aktivitas menit A–F, Finish Good, dll.
  [Save] → validate() → postData(endpoint, payload)
      → sukses: reset() + SuccessBanner (draft dibersihkan)
      → gagal: ErrorBanner (draft dipertahankan)
  [Back]  → navigate('/')
  [Clear] → confirm → reset()
```

401 dari submit mana pun → `authedFetch` refresh 1x → gagal → event
`jfi-entry:unauthorized` → App `logout()` → kembali ke LoginPage.

---

## 6. Daftar Halaman

Untuk **setiap** file di `src/pages/*`. Tujuh halaman; route form memakai `RingFormPage`
yang sama untuk tiga variant.

### 6.1 `LoginPage.tsx`

- **Tujuan:** layar masuk sebelum sesi valid.
- **Route:** bukan route `<Routes>`; dirender App saat `auth.status === 'loggedOut'`
  (di dalam `<main>` terpusat `max-w-md`).
- **Endpoint:** tidak langsung; memicu `onLogin(username, password)` → `login()` +
  `getMe()` (lihat §3.4).
- **Field/form:** input **Nama pengguna** (`autocomplete=username`), input **Kata sandi**
  (`type=password`, `autocomplete=current-password`), tombol **Masuk** (disabled saat
  `submitting`, label "Memproses...").
- **Fitur:** validasi lokal (username & password wajib), pesan error (merah) atau
  `notice` (amber, mis. `ENTRY_DENIED_MESSAGE`), logo + badge "Work Sheet".

### 6.2 `Landing.tsx`

- **Tujuan:** home — katalog worksheet + profil + logout.
- **Route:** `/`.
- **Endpoint:** tidak langsung.
- **Konten:** bar akun (nama + Keluar), logo, badge "Work Sheet", nav 6 kartu
  `WORKSHEETS` + kartu "Profil Saya".
- **Fitur:** `Link` ke setiap route worksheet dan `PROFILE_ROUTE`.

### 6.3 `ProfilePage.tsx`

- **Tujuan:** kelola profil akun sendiri (info, nama lengkap, kata sandi).
- **Route:** `/profile` (`PROFILE_ROUTE`).
- **Endpoint:** `GET /api/auth/user/now` (via boot), `PATCH /api/auth/user/now`
  (via `updateProfile`).
- **Field/form:**
  - **Informasi Akun** (read-only): Nama Pengguna, Peran (`role_name`), Akun dibuat,
    Terakhir diperbarui (format `toLocaleString('id-ID')`).
  - **Nama Lengkap**: input teks + tombol **Simpan Nama Lengkap** → `updateProfile({ full_name })`.
  - **Kata Sandi**: input sandi baru + ulangi + tombol **Ganti Kata Sandi** →
    `updateProfile({ password })`.
- **Fitur:** validasi (nama non-kosong; password ≥ 8 karakter; konfirmasi cocok);
  notice sukses/error inline; `onUserUpdated` memperbarui `auth.user`; bar akun + Keluar;
  link "‹ Kembali" ke `/`.

### 6.4 `RingFormPage.tsx` (variant ring-1 / ring-2 / ring-3)

- **Tujuan:** form entry Ring 1/2/3 (satu komponen reusable).
- **Route:** `/ring-1`, `/ring-2`, `/ring-3`.
- **Endpoint:**
  - `GET /api/cs/produksi/lhp/master-catalog?area=RING_1|RING_2|RING_3` (suggestions Size)
  - `GET /api/cs/produksi/lhp/master/jobdesc-options?area=...` (dari App → prop `jobDescOptions`)
  - `POST /api/cs/produksi/ring-satu|ring-dua|ring-tiga`
- **Props:** `title`, `endpoint` (`ring-satu|ring-dua|ring-tiga`), `jobDescOptions`,
  `storageKey`, `variant` (`ring-1|ring-2|ring-3`), `operatorName`.
- **Form (kartu):**
  - **Information:** Operator Name (readOnly), SO Number (wajib), Job Description
    (select, wajib), Job Noted (textarea; wajib jika JD = NONE).
  - **Product:** Product (select, wajib; `fullWidth` kecuali ring-3), Material Type
    (select, wajib), Material Noted (teks; wajib jika Product/Material = NONE),
    Thickness (select), Class (wajib), Size (wajib, **autocomplete `machineSizes`**),
    Noted Size (OD/ID) (teks; wajib jika Thickness = NONE).
  - **Time & Activities:** Shift (chip, wajib), TimeTracker (wajib), Ganti Order-A,
    Repair-B, Material Tunggu-C, Operator-D, Maintenance-E, Checking-F (menit, opsional),
    Time Note.
  - **Quantity:** Finish Good (angka).
- **Fitur:**
  - **Varian ring-1** menaruh **Class lalu Size**; **ring-2/ring-3** menaruh **Size lalu
    Class**. `Product` `fullWidth` hanya di ring-1/ring-2; di ring-3 `Material Noted`
    yang `fullWidth`.
  - `machineSizes` = `catalog.find(m => m.namaMc === jobDescription)?.sizes ?? []`.
  - Validasi: `soNo`, `class`, `size`, `timeStart`, `timeEnd`, `shift` wajib; note
    kondisional (lihat §4.5.1 & §5.5).
  - Draft `jfi.entry.ring1.v5 | ring2.v5 | ring3.v5`.
  - Submit sukses → `reset()` + `SuccessBanner`; gagal → `ErrorBanner` (draft tetap).
  - `handleClear` → `window.confirm('Yakin ingin mengosongkan seluruh form?')`.
- **Header:** `PageHeader title="Production {title}"` → "Production Ring 1/2/3".

### 6.5 `SeFormPage.tsx`

- **Tujuan:** form entry Sealing Element.
- **Route:** `/se`.
- **Endpoint:**
  - `GET /api/cs/produksi/lhp/master-catalog?area=SE` (suggestions Size)
  - `GET /api/cs/produksi/lhp/master/jobdesc-options?area=SE` (dari App → prop `jobDescOptions`)
  - `POST /api/cs/produksi/se`
- **Props:** `operatorName`, `jobDescOptions?` (fallback `SE_JOB_DESC`).
- **Form (kartu):**
  - **Information:** Operator Name (readOnly), SO Number (wajib), Job Description
    (select, wajib), Job Noted (textarea; wajib jika JD = NONE).
  - **Type:** Size (wajib, autocomplete `machineSizes`), Class (wajib), Thickness
    (select `SE_THICKNESS`), Noted Size (OD/ID) (teks).
  - **Material:** HOOP (`SE_MATERIAL_HOOP`), FILLER (`SE_MATERIAL_FILLER`),
    IR (`MATERIAL_TYPE`), OR (`MATERIAL_TYPE`), Material Noted (teks; wajib jika salah
    satu material = NONE).
  - **Time & Activities:** Shift (wajib), TimeTracker (wajib), aktivitas A–F (menit),
    Time Note.
  - **Quantity:** Finish Good.
- **Fitur:** `jobDescList = jobDescOptions?.length ? jobDescOptions : SE_JOB_DESC`;
  validasi `soNo`, `size`, `class`, `timeStart`, `timeEnd`, `shift`; note kondisional;
  draft `jfi.entry.se.v4`; header "Production Sealing Element".

### 6.6 `DjgFormPage.tsx`

- **Tujuan:** form entry Double Jacketed Gasket.
- **Route:** `/djg`.
- **Endpoint:** `POST /api/cs/produksi/djg`. **Tidak** memakai master-catalog /
  jobdesc-options (Job Description statis `DJG_JOB_DESC`).
- **Props:** `operatorName`.
- **Form (kartu):**
  - **Information:** Operator Name (readOnly), SO Number (wajib), Product Name (wajib),
    Job Description (select `DJG_JOB_DESC`, wajib), Job Noted (textarea; wajib jika JD = NONE).
  - **Size:** ID (teks, opsional), OD (teks, opsional), Product Type (select
    `DJG_PRODUCT_TYPE`, wajib), Thickness (select `DJG_THICKNESS`), Noted Size (OD/ID)
    (wajib jika Product Type/Thickness = NONE).
  - **Material:** METAL (`DJG_MATERIAL_METAL`), FILLER (`DJG_MATERIAL_FILLER`),
    Material Noted (wajib jika METAL/FILLER = NONE).
  - **Time & Activities:** TimeTracker (wajib) + Time Note. **Tidak ada Shift**, tidak
    ada aktivitas A–F.
  - **Quantity:** Finish Good (`fg`), Rework (`rework`).
- **Fitur:** validasi `productName`, `soNo`, `timeStart`, `timeEnd` + note kondisional;
  draft `jfi.entry.djg.v2`; header "Production Double Jacketed Gasket".

### 6.7 `GnmFormPage.tsx`

- **Tujuan:** form entry Gasket Non Metal.
- **Route:** `/gnm`.
- **Endpoint:** `POST /api/cs/produksi/gnm`. Job Description statis `GNM_JOB_DESC`.
- **Props:** `operatorName`.
- **Form (kartu):**
  - **Information:** Operator Name (readOnly), SO Number (wajib), Job Description
    (select `GNM_JOB_DESC`, wajib), Job Noted (textarea; wajib jika JD = NONE).
  - **Product:** Size (wajib), Class (wajib), Type 1 (`GNM_TYPE_1`), Type 2 (`GNM_TYPE_2`),
    Thickness (`GNM_THICKNESS`), Noted (textarea; wajib jika Type1/Type2/Thickness = NONE).
  - **Material:** Material Noted (textarea, opsional).
  - **Time & Activities:** Shift (wajib), TimeTracker (wajib), aktivitas A–F (menit),
    Time Note.
  - **Quantity:** Finish Good.
- **Fitur:** validasi `soNo`, `size`, `class`, `shift`, `timeStart`, `timeEnd` + note
  kondisional; draft `jfi.entry.gnm.v1`; header "Production Gasket Non Metal".

### 6.8 Ringkasan halaman ↔ route ↔ endpoint

| Halaman (file) | Route | Endpoint utama | Endpoint master |
|---|---|---|---|
| `LoginPage.tsx` | (layar login) | `POST /api/auth/user/login`, `GET /api/auth/user/now` | — |
| `Landing.tsx` | `/` | — | — |
| `ProfilePage.tsx` | `/profile` | `PATCH /api/auth/user/now` | — |
| `RingFormPage.tsx` | `/ring-1`, `/ring-2`, `/ring-3` | `POST /api/cs/produksi/ring-satu|ring-dua|ring-tiga` | `master-catalog?area=RING_1|2|3`, `jobdesc-options?area=RING_1|2|3` |
| `SeFormPage.tsx` | `/se` | `POST /api/cs/produksi/se` | `master-catalog?area=SE`, `jobdesc-options?area=SE` |
| `DjgFormPage.tsx` | `/djg` | `POST /api/cs/produksi/djg` | — |
| `GnmFormPage.tsx` | `/gnm` | `POST /api/cs/produksi/gnm` | — |

---

## 7. Catatan Drift Dokumentasi

Perbedaan antara kode aktual dan dokumen lama (`README.md`, `AGENTS.md`) yang harus
diperhatikan penulis ulang:

| Item | Dokumen lama | Kode aktual |
|---|---|---|
| Versi `storageKey` | AGENTS: `ring1.v4`…`se.v3` | `ring1/2/3.v5`, `se.v4`, `djg.v2`, `gnm.v1` |
| Jumlah worksheet | README/DESIGN: "five worksheets" | **Enam** di `WORKSHEETS` (termasuk GNM); enam `<Route>` form + `/profile` |
| GNM | tidak disebut di README fitur | Ada halaman `GnmFormPage` + route `/gnm` + endpoint `gnm` |
| `hooks/useClock.ts` | README menyebut live clock | **Tidak ada**; waktu via `nowHHMM()` di `TimeTracker` |
| Tailwind | README: "v4 (Vite plugin)" | **v3** via PostCSS |
| Permission code | migrasi README: `production:entry:create` | Kode aktual: **`production:entry:access`** |
| Struktur proyek README | hanya Ring/SE/DJG | Tambah GNM; `lib/` juga berisi `base/tokenStore/auth/http/permission/routes` |
| README Work Flow | "SO number locked to task session" | SO Number **diketik manual** (tidak ada sesi tugas) |

---

## 8. Catatan Migrasi ke Next.js

Tujuan: aplikasi ini menjadi **area `/entry/*`** di satu aplikasi Next.js (App Router),
berdampingan dengan dashboard admin (`/dashboard/*`), memakai satu MySQL (2 database)
dan auth JWT bersama.

### 8.1 Pemetaan route → App Router

Semua halaman adalah interaktif (state, `localStorage`, event) → **client component**.
Rekomendasi struktur (route group `/entry`):

| Route lama | Route Next.js | Jenis |
|---|---|---|
| (login) | `/login` | Client page (`LoginPage`) — atau gabung dengan auth area |
| `/` | `/entry` | Client page (`Landing`) |
| `/profile` | `/entry/profile` | Client page (`ProfilePage`) |
| `/ring-1` | `/entry/ring-1` | Client page (Ring variant) |
| `/ring-2` | `/entry/ring-2` | Client page |
| `/ring-3` | `/entry/ring-3` | Client page |
| `/se` | `/entry/se` | Client page |
| `/djg` | `/entry/djg` | Client page |
| `/gnm` | `/entry/gnm` | Client page |
| `*` | `not-found` / redirect ke `/entry` | — |

Pertimbangkan `app/entry/layout.tsx` sebagai wrapper (setara `<main>` App: bg `#F9F9F9`,
padding, gate sesi), dan `app/entry/(auth)/login/page.tsx` bila login dipisah.

**Route Handlers (opsional):** bila memilih pola BFF, buat proxy `app/api/...` agar
token pindah ke **httpOnly cookie** (memperbaiki isu `localStorage`). Jika tetap
memanggil csServices/auth-backend langsung dari browser, `NEXT_PUBLIC_API_BASE_URL`
menggantikan `VITE_API_BASE_URL` (di-inline saat build).

### 8.2 Yang menjadi **client component** (`'use client'`)

Semua halaman form + `Landing` + `ProfilePage` + `LoginPage` + seluruh komponen
`src/components/*` + `useDraft`. Alasan: memakai `useState/useEffect/useRef`,
`localStorage`, `window.confirm`, `window.dispatchEvent/addEventListener`,
`useNavigate`/`useRouter`, dan `fetch`.

### 8.3 State & auth

- **Auth state** saat ini di `App.tsx` (`AuthState` union) → pindahkan ke Context/Provider
  atau store ringan (Zustand) di `app/entry/layout.tsx` + hook `useSession()`.
- **`authedFetch`** (single-flight refresh + event 401) → jadikan util client bersama
  (mis. `lib/http.ts`) dipakai semua fetch entry & dashboard. Ganti `window.dispatchEvent`
  dengan callback store / event bus. Bila BFF + cookie, refresh ditangani Route Handler
  dan `Authorization` header tidak lagi diperlukan.
- **`tokenStore`** → di Next.js utamakan httpOnly cookie via Route Handler. Jika tetap
  di client, gunakan util yang sama tetapi sadari risiko XSS.
- **Permission gate** (`hasPermission`, `production:entry:access`) → jalankan di client
  untuk UX **dan** tegakkan di server (Route Handler / csServices). Jangan andalkan
  client saja.

### 8.4 Endpoint → arah pemanggilan

- 4 endpoint auth (`login`, `refresh`, `getMe`, `updateProfile`) → bila BFF, jadikan
  Route Handler `app/api/auth/*` yang memanggil auth-backend; bila tidak, panggil
  auth-backend langsung dari client dengan base URL baru.
- 2 endpoint master (`master-catalog`, `jobdesc-options`) → boleh Route Handler
  (cache-able, `revalidate`) atau client fetch.
- 6 endpoint submit (`ring-satu/dua/tiga`, `se`, `djg`, `gnm`) → Route Handler proxy
  (menyembunyikan token, validasi server-side) atau client `POST` langsung.

### 8.5 Komponen reusable (pindah apa adanya, beri `'use client'`)

`FormCard`, `Field` (+autocomplete), `NumberField`, `SelectField`, `ShiftSelector`,
`TextAreaField`, `TimeTracker`, `ActionBar`, `Banners` (`SuccessBanner`/`ErrorBanner`),
`PageHeader` — semuanya murni presentational dan dapat dipakai ulang lintas area Next.js.

**Util yang dapat dipakai ulang:** `utils/time.ts`, `lib/notedHints.ts`,
`lib/permission.ts`, `constants/options.ts` (single source of truth opsi dropdown),
`hooks/useDraft.ts`.

### 8.6 Hal yang harus dijaga (jangan regress)

1. **`NONE_OPTION` = `"Tidak Ada Pilihan"`** harus jadi opsi pertama di setiap select
   yang memakainya, dan pasangan note-nya wajib diisi (validasi + hint) — lihat §5.5.
2. **Payload material/thickness** disamakan dengan form lama (komentar di
   `options.ts` menyatakan nilai disamakan dengan FormProductRing1/2, FormSealingElement).
3. **`toHHMM`/`normalizeTimeInput`** harus dipertahankan agar format waktu `HH:MM`
   konsisten dengan backend.
4. **Draft persistence** (`useDraft`) + bump versi key saat bentuk draft berubah.
5. **Operator Name** selalu dari akun (`readOnly`), **SO Number** diketik manual.
6. **Single-flight refresh** + auto-logout pada 401 ganda.
7. **Kolom grid 2 (`grid-cols-2`)** pada `FormCard`; `fullWidth` = `col-span-2`.
8. Perbedaan varian Ring: urutan Class/Size & `fullWidth` (ring-1 vs ring-2/3).

### 8.7 Aset & styling

- Pindahkan `public/assets/logo.png`, `public/favicon.svg`.
- Port `tailwind.config.js` (fontFamily sans/serif) + `index.css` (komponen
  `.card/.input-field/.btn-primary/.btn-danger`) ke setup Tailwind Next.js.
- Judul dokumen `Work Sheet`.

---

## 9. Ringkasan

- **Jumlah halaman:** **7** file di `src/pages/*` — `LoginPage`, `Landing`,
  `ProfilePage`, `RingFormPage` (reusable untuk Ring 1/2/3), `SeFormPage`,
  `DjgFormPage`, `GnmFormPage`.
- **Jumlah route:** **9** definisi `<Route>` di `App.tsx` (`/`, `/profile`,
  `/ring-1`, `/ring-2`, `/ring-3`, `/se`, `/djg`, `/gnm`, dan `*` → redirect `/`).
- **Jumlah endpoint yang dikonsumsi:** **12** —
  4 auth (`login`, `refresh`, `getMe`, `updateProfile`),
  2 master (`master-catalog`, `jobdesc-options`),
  6 submit (`ring-satu`, `ring-dua`, `ring-tiga`, `se`, `djg`, `gnm`).
- **Katalog worksheet:** **6** (`WORKSHEETS`: Ring 1/2/3, SE, DJG, GNM).
- **Path file yang ditulis:**
  `/c/Users/Celi/Documents/ngodonf/JFI-lhp/JFI-Backend/migrasi-nextjs/frontend/production-entry-website.md`
