# Spesifikasi Frontend — Aplikasi JFI (Next.js)

> **Spesifikasi implementasi** untuk frontend gabungan (dashboard + entry website)
> sebagai bagian dari satu aplikasi Next.js. Dokumen ini **preskriptif** (apa yang
> harus dibangun), diturunkan dari
> [`../frontend/frontend-gabungan.md`](../referensi/frontend-gabungan.md).
>
> Baca dulu [`../KONTEKS.md`](../KONTEKS.md) untuk konteks proyek & keputusan bersama.

---

## 1. Tujuan & Scope

Gabungkan **dua SPA** menjadi **satu aplikasi Next.js** dengan **dua area**:

| App lama | Peran | Target area |
|---|---|---|
| `dashboard` | Admin / management / foreman | **`/dashboard/*`** |
| `production-entry-website` | Operator produksi | **`/entry/*`** |

Plus **`/login`** bersama.

**In-scope:** semua halaman/view kedua app, auth & session, permission gate, layout
per area, komponen reusable, klien API.
**Out-of-scope:** backend (lihat [`backend.md`](backend.md)).

---

## 2. Arsitektur & Struktur Route

Next.js **App Router**, route group untuk dua area + satu halaman login.

```
app/
├── login/page.tsx                     # login bersama (client)
├── (entry)/                           # area operator
│   ├── layout.tsx                     # wrapper <main> sempit + gate sesi
│   ├── page.tsx                       # /entry  (Landing, katalog worksheet)
│   ├── profile/page.tsx
│   ├── ring-1/page.tsx  ring-2/…  ring-3/…  se/…  djg/…  gnm/…
├── (dashboard)/                       # area admin
│   ├── layout.tsx                     # Sidebar + Header + main
│   ├── dashboard/page.tsx             # overview
│   ├── ring-1…3, djg, se, gnm/page.tsx
│   ├── lhp/page.tsx  lhp/normal/…
│   ├── lhp/efisiensi/{machine,operator}/…  lhp/rekap/{machine,operator}/…
│   ├── master/kode-lhp/page.tsx  master/mesin-alias/page.tsx
│   ├── users/page.tsx  roles/page.tsx
├── layout.tsx                         # root (font, provider)
└── api/…                              # Route Handlers (lihat spek backend)
```

**Pemetaan route lama → baru:**

| Lama | Baru |
|---|---|
| entry `/` | `/entry` |
| entry `/profile` | `/entry/profile` |
| entry `/ring-1..3`, `/se`, `/djg`, `/gnm` | `/entry/ring-1..3`, `/entry/se`, `/entry/djg`, `/entry/gnm` |
| entry `*` | redirect `/entry` |
| dashboard `overview` | `/dashboard` |
| dashboard `ring1..gnm` | `/dashboard/{ring-1,ring-2,ring-3,djg,se,gnm}` |
| dashboard `lhp` | `/dashboard/lhp` |
| dashboard `lhp-normal` | `/dashboard/lhp/normal` |
| dashboard `lhp-eff-{machine,operator}` | `/dashboard/lhp/efisiensi/{machine,operator}` |
| dashboard `lhp-rekap-{machine,operator}` | `/dashboard/lhp/rekap/{machine,operator}` |
| dashboard `master-kode-lhp` | `/dashboard/master/kode-lhp` |
| dashboard `master-mesin-alias` | `/dashboard/master/mesin-alias` |
| dashboard `users` | `/dashboard/users` |
| dashboard `roles` | `/dashboard/roles` |

> Routing lama dashboard = state `activeTab` (tanpa URL) → tiap `TabId` jadi segmen route.
> `setActiveTab('x')` → `router.push('/dashboard/…')`.

---

## 3. Tech Stack

| Area | Pilihan |
|---|---|
| Framework | Next.js (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS v3 (PostCSS) |
| Chart | `chart.js` + `react-chartjs-2` |
| Excel | SheetJS (`xlsx`) |
| Ikon | `lucide-react` |
| Validasi form | zod (opsional, selaras backend) |

- Komponen interaktif → `"use client"`.
- TypeScript: pertahankan `verbatimModuleSyntax` (wajib `import type`).
- `basePath` bila tetap disajikan di sub-path (`/dashboard`) — atau pindah ke root
  dan sesuaikan tautan.

---

## 4. Auth & Session

**Satu mekanisme** untuk kedua area (menggantikan dua implementasi lama).

- **Token:** `tokenStore` (access + refresh). **Rekomendasi:** pindah ke **cookie
  httpOnly** via Route Handler (perbaikan keamanan). Bila tetap di client, pakai
  **satu** set key (mis. `jfi_access_token`/`jfi_refresh_token`).
- **`authedFetch` (single-flight refresh):**
  1. token kosong → gagal/redirect login;
  2. kirim `Authorization: Bearer`;
  3. 401 → refresh (satu Promise di-share untuk pemanggil konkuren) → retry;
  4. masih 401 → clear + paksa logout (callback store, bukan `window` event).
- **State sesi:** `loading | loggedOut | loggedIn` (`AuthUser`).
- **Login bersama** → setelah `getMe()`, arahkan:
  - punya `dashboard:access` → `/dashboard`
  - punya `production:entry:access` (tanpa dashboard) → `/entry`
  - punya keduanya → default `/dashboard` *(keputusan — lihat KONTEKS §5)*

**`hasPermission(user, code)`** (satu util):
```
user && (user.role_name === 'ADMIN' || user.permissions.includes('*') || user.permissions.includes(code))
```

**Kode permission dipakai frontend:**
`dashboard:access`, `production:entry:access`, `lhp:read`, `lhp:master:read`,
`lhp:master:manage`, `users:manage`, `roles:manage`,
`production:entry:update`, `production:entry:delete`.

**Gate:** client-side untuk UX **dan** server-side (middleware/guard) sebagai penjaga
sebenarnya.

---

## 5. Area `/entry` (Operator)

### 5.1 Layout

Wrapper sempit (mobile-first): `<main class="mx-auto min-h-[100dvh] w-full bg-[#F9F9F9] px-4 pb-8 pt-4 sm:px-6 lg:px-8">`.
Tidak ada navbar global; tiap halaman punya header sendiri (`PageHeader` / bar akun).

### 5.2 Halaman (7)

| Halaman | Route | Endpoint | Fitur |
|---|---|---|---|
| Login (bersama) | `/login` | `POST /api/auth/user/login`, `GET /api/auth/user/now` | validasi lokal, notice izin |
| Landing | `/entry` | — | 6 kartu worksheet + Profil |
| Profile | `/entry/profile` | `PATCH /api/auth/user/now` | info akun (readOnly), ubah nama, ganti sandi (≥8) |
| RingForm | `/entry/ring-1..3` | `POST /api/cs/produksi/ring-satu\|ring-dua\|ring-tiga` + master | varian ring, autocomplete Size |
| SeForm | `/entry/se` | `POST /api/cs/produksi/se` + master | material HOOP/FILLER/IR/OR |
| DjgForm | `/entry/djg` | `POST /api/cs/produksi/djg` | ID/OD/Type/Metal/Filler, **tanpa shift** |
| GnmForm | `/entry/gnm` | `POST /api/cs/produksi/gnm` | Type1/Type2/Thickness |

Master endpoints: `GET /api/cs/produksi/lhp/master-catalog?area=` (autocomplete Size),
`GET /api/cs/produksi/lhp/master/jobdesc-options?area=` (opsi Job Description dinamis;
DJG & GNM pakai daftar statis).

### 5.3 Komponen form (reusable)

`FormCard` (grid 2 kolom) · `Field` (teks + autocomplete) · `NumberField` (≥0) ·
`SelectField` · `ShiftSelector` (chip) · `TextAreaField` · `TimeTracker` (START/STOP) ·
`ActionBar` (Back/Save/Clear) · `Banners` (Success/Error) · `PageHeader`.

### 5.4 Perilaku wajib

- **`NONE_OPTION` = `"Tidak Ada Pilihan"`** selalu opsi pertama tiap select; memaksa
  field note pasangannya (hint + validasi). Aturan per area: lihat
  [`../frontend/production-entry-website.md`](../referensi/production-entry-website.md) §5.5.
- **Waktu** `HH:MM` via `toHHMM`/`normalizeTimeInput`.
- **Draft autosave** (`useDraft`): key `jfi.entry.ring1..3.v5`, `se.v4`, `djg.v2`, `gnm.v1`;
  bump versi saat bentuk draft berubah; reset saat sukses/Clear.
- **Operator Name** dari akun (readOnly); **SO Number** diketik manual.
- Varian Ring: ring-1 **Class→Size**; ring-2/3 **Size→Class**.

---

## 6. Area `/dashboard` (Admin)

### 6.1 Layout

`Sidebar` (280px; off-canvas < lg) + `Header` (sticky) + `<main>` (`max-w-[1440px]`).

- **Sidebar** kategori: **Dashboard Production** (ring1..gnm, selalu) ·
  **Laporan** (`lhp`, butuh `lhp:read`) · **Master Data** (`master-kode-lhp` "Tabel Effisien",
  `master-mesin-alias` "Tabel Job Desc", butuh `lhp:master:read`) · **Settings**
  (`users` butuh `users:manage`, `roles` butuh `roles:manage`). Footer: user + logout.
- **Header**: tombol hamburger (`< lg`) + judul halaman.

### 6.2 Halaman (17 tab → route)

| Route | View | Permission |
|---|---|---|
| `/dashboard` | Overview (Management/Foreman home) | `dashboard:access` |
| `/dashboard/{ring-1,ring-2,ring-3,djg,se,gnm}` | ProductionModuleView | `dashboard:access` |
| `/dashboard/lhp` | LhpReportsView (menu) | `lhp:read` |
| `/dashboard/lhp/normal` | LhpView | `lhp:read` |
| `/dashboard/lhp/efisiensi/{machine,operator}` | LhpEfficiencyView | `lhp:read` |
| `/dashboard/lhp/rekap/{machine,operator}` | LhpEfficiencyView (recap) | `lhp:read` |
| `/dashboard/master/kode-lhp` | MasterKodeLhpView | `lhp:master:read` / `lhp:master:manage` |
| `/dashboard/master/mesin-alias` | MasterMesinAliasView | `lhp:master:read` / `lhp:master:manage` |
| `/dashboard/users` | UsersView | `users:manage` |
| `/dashboard/roles` | RolesView | `roles:manage` |

Detail tiap view: [`../frontend/dashboard.md`](../referensi/dashboard.md) §5.

### 6.3 Fitur kunci

- **Overview**: filter periode (preset + rentang), KPI, chart (Doughnut/Bar),
  top operator, aktivitas terbaru. **Auto-refresh 30 detik** — **hanya** stats.
- **Modul produksi**: `DataTable` server-side (search debounce, filter tanggal,
  paginasi, skeleton), aksi Detail/Edit/Hapus; edit via `EditRecordModal` +
  `toPayload`; KPI FG/Reject dari halaman aktif.
- **LHP**: filter area/bulan/rentang/kata kunci; KPI; ekspor Excel; shift "(turunan)".
- **Efisiensi**: mode `entities → daily → recap`; footer total; ekspor; warnings.
- **Master**: CRUD kode & mesin-alias (PK komposit via key di body).
- **Users/Roles**: CRUD + override izin per-user (ALLOW/DENY) + set izin role.

**Foreman scoping:** `FOREMAN_RING_1/2/3/SE/DJG` → area; stats dikirim `module=<area>`;
area LHP & master terkunci; `FOREMAN_GNM` tidak ada → GNM management.

---

## 7. Komponen & Util Reusable (satu `components/` + `lib/`)

**Komponen:** `FormCard`, `Field`, `NumberField`, `SelectField`, `ShiftSelector`,
`TextAreaField`, `TimeTracker`, `ActionBar`, `Banners`, `PageHeader` (dari entry);
`DataTable`, `MetricCard`, `ModuleHeader`, `DetailModal`, `EditRecordModal`, `Dialog`,
`Charts/*`, `Sidebar`, `Header` (dari dashboard).

**Util (`lib/`):** `http.ts` (authedFetch), `auth.ts`, `token.ts`, `permission.ts`,
`time.ts`, `notedHints.ts`, `options.ts`, `dateRange.ts`, `lhpPeriod.ts`, `areas.ts`,
`moduleFields.ts`, `moduleLabels.ts`, `roleHome.ts`, `excelExporter.ts`, `lhpExport.ts`,
`types/*`.

---

## 8. Klien API

- **Base:** route relatif (`/api/auth/*`, `/api/cs/produksi/*`) — satu origin.
- **Envelope:** auth `{ status, data }` (unwrap); cs **flat** (`{ data, pagination }`,
  `{ message }`). **Jangan seragamkan** tanpa ubah pemanggil.
- **Mapping field:** produksi/LHP **camelCase**; auth **snake_case**
  (`full_name`, `role_name`, `created_at`). Jaga konversi.
- **401:** refresh sekali → gagal → logout global.

---

## 9. Kriteria Penerimaan (Definition of Done)

- [ ] `/login` → arahkan ke `/dashboard` atau `/entry` sesuai permission.
- [ ] Area `/entry`: 6 form + Landing + Profile berfungsi; submit sukses & draft autosave.
- [ ] `NONE_OPTION` memaksa note; format waktu `HH:MM`; validasi sesuai.
- [ ] Area `/dashboard`: 17 tab jadi route; Sidebar/Header/modal berfungsi.
- [ ] CRUD produksi (edit/hapus) sesuai permission (`production:entry:update/delete`).
- [ ] LHP normal + efisiensi/rekap + ekspor Excel; master CRUD; users/roles + override.
- [ ] Auto-refresh 30s hanya stats.
- [ ] Foreman scoping benar di UI (stats, area LHP, master).
- [ ] 401 → refresh sekali → logout; gate permission di client & server.
- [ ] Bypass `ADMIN`/`*` konsisten.

---

## 10. Referensi

- [`../referensi/frontend-gabungan.md`](../referensi/frontend-gabungan.md) — gabungan dua app (sumber utama).
- [`../referensi/dashboard.md`](../referensi/dashboard.md) — detail dashboard.
- [`../referensi/production-entry-website.md`](../referensi/production-entry-website.md) — detail entry.
- [`../KONTEKS.md`](../KONTEKS.md) — konteks proyek & keputusan.
