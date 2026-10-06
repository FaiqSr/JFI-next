# Prompt Implementasi — Aplikasi JFI (Next.js)

> **Prompt tugas.** Baca [`README.md`](./README.md) (urutan baca) lalu dokumen
> [`KONTEKS.md`](./KONTEKS.md), [`spek/backend.md`](./spek/backend.md), dan
> [`spek/frontend.md`](./spek/frontend.md) **penuh** sebelum menulis kode.
> Dokumen di [`referensi/`](./referensi/) adalah rujukan detail (payload/response).

---

## Prompt

**Peran:** Kamu adalah senior full-stack engineer. Bangun **satu aplikasi Next.js**
untuk sistem tracking produksi manufaktur **JFI**, hasil konsolidasi 4 repo lama
(2 backend Express, 2 web React SPA).

### Tugas

Implementasikan aplikasi Next.js dengan **dua area** dan **satu backend**:

1. **Backend** (Route Handlers `app/api/**`): gabungan `auth-backend` + `csServices`
   di atas **satu database MySQL** `jfi_db` (16 tabel), dengan **relasi FK**
   `operator_id` → `users.id` (ON DELETE SET NULL). 65 endpoint.
2. **Frontend** (App Router): area **`/dashboard/*`** (admin, dari `dashboard`) dan
   **`/entry/*`** (operator, dari `production-entry-website`), plus **`/login`** bersama.

### Sumber kebenaran (WAJIB dibaca sebelum menulis kode)

| Dokumen | Isi |
|---|---|
| [`README.md`](./README.md) | Peta paket & urutan baca. |
| [`KONTEKS.md`](./KONTEKS.md) | Konteks proyek, keputusan, hal yang harus dijaga. |
| [`spek/backend.md`](./spek/backend.md) | **Spesifikasi backend** — DB, endpoint, auth, guard, validasi. |
| [`spek/frontend.md`](./spek/frontend.md) | **Spesifikasi frontend** — route, layout, halaman, komponen. |
| [`referensi/backend-gabungan.md`](./referensi/backend-gabungan.md) | DDL lengkap + relasi FK + daftar endpoint. |
| [`referensi/csServices.md`](./referensi/csServices.md) | Detail payload/response API produksi & LHP. |
| [`referensi/auth-backend.md`](./referensi/auth-backend.md) | Detail auth/JWT/permission. |
| [`referensi/frontend-gabungan.md`](./referensi/frontend-gabungan.md) | Detail dua frontend + titik gabung. |
| [`referensi/dashboard.md`](./referensi/dashboard.md) | Detail dashboard admin. |
| [`referensi/production-entry-website.md`](./referensi/production-entry-website.md) | Detail entry website operator. |
| [`referensi/ARSITEKTUR.md`](./referensi/ARSITEKTUR.md) | Arsitektur sistem lama. |
| [`referensi/RENCANA-MIGRASI.md`](./referensi/RENCANA-MIGRASI.md) | Strategi & fase migrasi. |

### Aturan keras (jangan dilanggar)

1. **Kontrak wire identik** dengan service lama:
   - Auth (`/api/auth/*`): envelope `{ status, data, message? }`.
   - CS (`/api/cs/produksi/*`): envelope **flat** (`{ data, pagination }`, `{ data }`,
     `{ message }`). **JANGAN** ikuti `openapi.yml` csServices (keliru) — ikuti kode aktual.
2. **Path eksternal dipertahankan**: `/api/auth/*` dan `/api/cs/produksi/*`.
3. **Satu DB** `jfi_db`; tipe `id` **signed INT**; FK `operator_id → users(id)`
   **ON DELETE SET NULL** (hapus user ≠ hapus data produksi).
4. **JWT**: HS256; access `{ sub, username, role_id, role_name, permissions[] }` (15m);
   refresh `{ sub }` (7d). `permissions` = `(role ∪ ALLOW) − DENY`.
5. **Guard** `requirePermission`: bypass `role_name === 'ADMIN'` atau `permissions.includes('*')`.
6. **Foreman scoping** area LHP (`FOREMAN_RING_1/2/3/SE/DJG`); `FOREMAN_DJG` diblokir dari LHP.
7. **Migrasi idempotent** (boot berulang aman) + seed roles/permissions/admin/kode_lhp/mesin_alias.
8. **Validasi zod**: tolak field tak dikenal; `shift` wajib (Ring/SE/GNM, bukan DJG);
   note wajib saat select `"Tidak Ada Pilihan"`.
9. **Frontend**: satu util auth/fetch/permission untuk dua area; `NONE_OPTION`
   ("Tidak Ada Pilihan") selalu opsi pertama + memaksa note; waktu `HH:MM`;
   draft autosave entry; auto-refresh 30s **hanya** stats.
10. **Jangan** menyamakan dua gaya envelope, jangan campur camelCase (produksi) & snake_case (auth).

### Urutan kerja yang disarankan

1. **Scaffold**: Next.js (App Router) + TS + Tailwind v3 + `mysql2` + `zod` + `jsonwebtoken` + `bcrypt`.
2. **Fondasi DB**: `lib/db.ts` (pool satu DB), `lib/env.ts`, `lib/migrate.ts`
   (DDL 16 tabel + FK + seed idempotent) — ikuti [`spek/backend.md`](./spek/backend.md) §4.
3. **Auth**: JWT, password, guard, seed role/permission; endpoint `/api/auth/*` (19).
4. **API CS**: semua endpoint `/api/cs/produksi/*` (45) + LHP/efisiensi + logging + rate limit.
5. **Frontend Entry**: `/login`, `/entry/*` (7 halaman) + komponen form.
6. **Frontend Dashboard**: `/dashboard/*` (17 route) + layout + komponen tabel/chart/modal.
7. **Verifikasi**: jalankan checklist di [`spek/backend.md`](./spek/backend.md) §9 dan
   [`spek/frontend.md`](./spek/frontend.md) §9.

### Cara kerja

- Kerjakan **bertahap per fase**; setelah tiap fase, jalankan verifikasi (type-check,
  build, dan uji endpoint terkait) sebelum lanjut.
- Untuk detail payload/response spesifik, **rujuk dokumen di [`referensi/`](./referensi/)**
  (jangan menebak).
- Jika ada ambiguitas yang memengaruhi arsitektur, **tanyakan** — jangan asumsikan
  (mis. lihat pertanyaan terbuka di [`KONTEKS.md`](./KONTEKS.md) §5).

### Output yang diharapkan

- Proyek Next.js yang bisa dijalankan (`npm run dev`), migrasi otomatis saat boot.
- Kedua area berfungsi dengan paritas perilaku terhadap app lama.
- Tidak ada regresi pada kontrak API yang dipakai dashboard/entry.

---

## Catatan pemakaian

- Bila agen punya batas konteks: berikan **`spek/backend.md`** dulu (fase 1–4),
  lalu **`spek/frontend.md`** (fase 5–6), dengan `KONTEKS.md` sebagai pembuka.
- Fase backend & frontend boleh didelegasikan ke dua agen paralel **setelah**
  scaffold + skema DB disepakati.
