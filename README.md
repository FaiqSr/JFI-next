# JFI — Sistem Tracking Produksi (Next.js)

Aplikasi konsolidasi dari 4 repo lama (`auth-backend`, `csServices`, `dashboard`,
`production-entry-website`) menjadi **satu aplikasi Next.js**:

- **Satu backend** — Route Handlers `app/api/**` di atas **satu database Postgres (Neon)** (16 tabel).
- **Satu frontend** dengan **dua area**: `/dashboard/*` (admin) dan `/entry/*` (operator), plus `/login` bersama.

Referensi spesifikasi ada di folder [`final/`](./final) (`spek/backend.md`, `spek/frontend.md`, `KONTEKS.md`, `referensi/`).

## Menjalankan

```bash
# 1. Siapkan environment
cp .env.example .env        # Windows: copy .env.example .env
#    isi DATABASE_URL (Neon) dan JWT_ACCESS_SECRET / JWT_REFRESH_SECRET

# 2. (opsional) jalankan migrasi + seed manual
npm run migrate             # migrasi juga otomatis saat request API pertama

# 3. Jalankan dev server
npm run dev                 # http://localhost:3000
```

Login default (dibuat saat seed bila belum ada): **`admin` / `admin12345`**.
Ganti segera setelah login pertama.

> Karena satu app, tidak ada lagi risiko mismatch `JWT_ACCESS_SECRET` antar-service.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Build produksi |
| `npm run start` | Jalankan hasil build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run verify` | Uji logika murni (LHP, shift, KODE, efisiensi, validasi) — tanpa DB |
| `npm run migrate` | Migrasi + seed manual (opsional) |

## Arsitektur

```
app/
├── api/
│   ├── auth/**                  # 19 endpoint  — envelope { status, data, message? }
│   ├── cs/produksi/**           # 45 endpoint  — envelope FLAT ({ data, pagination }, { message })
│   └── health                   # 1  endpoint  — { status, message }
├── login/                       # login bersama
├── entry/                       # area operator (7 halaman)
└── dashboard/                   # area admin (17 route)
lib/
├── db.ts env.ts http.ts utils.ts constants.ts
├── migrate.ts bootstrap.ts
├── auth/                        # jwt, password, guard, repo, service
├── produksi/                    # entry CRUD, dashboard stats/all-data
├── lhp/                         # calc, kode, shift, efficiency, service, repo
├── validation/                  # zod DTO (auth + produksi + lhp)
├── client/                      # sisi browser: http, auth, api, session, hooks
└── seed/                        # data seed (roles, permissions, kode-lhp, mesin-alias)
```

Lapisan backend mengikuti kode lama: `route handler → (validation) → service → repo`.

## Aturan kontrak yang dijaga (jangan regresi)

1. **Dua gaya envelope** — auth `{ status, data }`, cs **flat**. Jangan diseragamkan.
2. **Path eksternal** `/api/auth/*` dan `/api/cs/produksi/*` dipertahankan.
3. **Satu DB** (Postgres/Neon); `id` **signed INT**; FK `operator_id → users(id)`
   **ON DELETE SET NULL** (hapus user ≠ hapus data produksi).
4. **JWT HS256** — access `{ sub, username, role_id, role_name, permissions[] }` (15m),
   refresh `{ sub }` (7d). `permissions = (role ∪ ALLOW) − DENY`.
5. **Guard** bypass `role_name === 'ADMIN'` atau `permissions.includes('*')`.
6. **Akses produksi berbasis rule** — satu role `FOREMAN`; halaman dashboard dibuka bila
   user punya rule `production:<area>:access` (area: `ring-1/ring-2/ring-3/se/djg/gnm`).
   CRUD per area memakai `production:<area>:create/update/delete`, dan `manage`
   mencakup ketiganya. Rule lama `FOREMAN_<AREA>` dimigrasikan otomatis ke `FOREMAN`
   + ALLOW override per area.
7. **Migrasi idempotent** + seed roles/permissions/admin/kode_lhp/mesin_alias.
8. **Validasi zod** strict; `shift` wajib (Ring/SE/GNM, bukan DJG);
   `NONE_OPTION` (`"Tidak Ada Pilihan"`) memaksa note pasangannya.
9. `jamProduksi` dalam **MENIT** (disengaja); `jamKerja` dalam jam.
10. DJG & GNM **tidak ikut** LHP; LHP hanya RING_1/2/3/SE.

## Catatan penting

- **Seed `cs_kode_lhp`**: seeder memakai guard jumlah baris per area — area yang sudah
  terisi tidak pernah ditimpa, sehingga suntingan admin awet dan seed tetap idempoten.
  Data seed di `lib/seed/kode-lhp.data.ts` diregenerasi secara deterministik mengikuti
  distribusi area yang didokumentasikan (RING_1 529, RING_2 778, RING_3 815, SE 847). Untuk
  data plant yang sesungguhnya, ganti modul ini dengan dump resmi lalu jalankan `npm run migrate`.
- **Rate limit** heavy aktif di: `dashboard/all-data`, `lhp/export`, `lhp/efficiency/*`, `logs*`.
- **Auto-refresh 30 detik** hanya untuk stats di halaman Overview.
- **Draft autosave** form entry memakai kunci `jfi.entry.{ring1..3}.v5`, `se.v4`, `djg.v2`, `gnm.v1`.
