# JFI → Next.js — Paket Implementasi (FINAL)

**Instruksi untuk AI agent / developer:**

> Baca **seluruh dokumen** di folder ini secara berurutan, lalu **implementasikan**
> aplikasi Next.js sesuai spesifikasi. Mulai dari bagian "Urutan Baca" di bawah.

Folder ini **mandiri** (self-contained): seluruh informasi yang dibutuhkan untuk
membangun aplikasi ada di sini. Tidak perlu akses ke repo lama.

---

## Urutan Baca (WAJIB, berurutan)

| # | Dokumen | Isi | Prioritas |
|---|---|---|---|
| 1 | [`PROMPT-IMPLEMENTASI.md`](./PROMPT-IMPLEMENTASI.md) | **Prompt tugas** — apa yang harus dibangun, aturan keras, urutan kerja. | **Mulai di sini** |
| 2 | [`KONTEKS.md`](./KONTEKS.md) | Konteks proyek, terminologi, hal yang harus dijaga, keputusan terbuka. | Tinggi |
| 3 | [`spek/backend.md`](./spek/backend.md) | **Spesifikasi backend** — DB, 65 endpoint, auth, guard, validasi. | Tinggi |
| 4 | [`spek/frontend.md`](./spek/frontend.md) | **Spesifikasi frontend** — route, layout, halaman, komponen. | Tinggi |
| 5 | [`referensi/backend-gabungan.md`](./referensi/backend-gabungan.md) | DDL lengkap + relasi FK + daftar endpoint. | Referensi |
| 6 | [`referensi/csServices.md`](./referensi/csServices.md) | Detail payload/response API produksi & LHP. | Referensi |
| 7 | [`referensi/auth-backend.md`](./referensi/auth-backend.md) | Detail auth/JWT/permission. | Referensi |
| 8 | [`referensi/frontend-gabungan.md`](./referensi/frontend-gabungan.md) | Gabungan dua frontend + titik gabung. | Referensi |
| 9 | [`referensi/dashboard.md`](./referensi/dashboard.md) | Detail dashboard admin. | Referensi |
| 10 | [`referensi/production-entry-website.md`](./referensi/production-entry-website.md) | Detail entry website operator. | Referensi |
| 11 | [`referensi/ARSITEKTUR.md`](./referensi/ARSITEKTUR.md) | Arsitektur sistem lama (sebelum migrasi). | Latar |
| 12 | [`referensi/RENCANA-MIGRASI.md`](./referensi/RENCANA-MIGRASI.md) | Strategi migrasi bertahap & pemetaan route. | Latar |

> Dokumen **1–4 wajib** dibaca penuh sebelum menulis kode. Dokumen **5–12** dibuka
> sesuai kebutuhan saat mengerjakan endpoint/halaman tertentu.

---

## Ringkas Tugas

Bangun **satu aplikasi Next.js** untuk sistem tracking produksi JFI:

- **Satu backend** (Route Handlers `app/api/**`) = gabungan `auth-backend` + `csServices`,
  di atas **satu database MySQL** `jfi_db` (16 tabel), dengan **relasi FK**
  `operator_id` → `users.id` (**ON DELETE SET NULL**). **65 endpoint**.
- **Satu frontend** (App Router) dengan **dua area**:
  - **`/dashboard/*`** — admin/management/foreman (17 route).
  - **`/entry/*`** — operator produksi (7 halaman).
  - **`/login`** — login bersama.

**Aturan paling krusial (detail di [`PROMPT-IMPLEMENTASI.md`](./PROMPT-IMPLEMENTASI.md)):**

1. Kontrak wire **identik** dengan service lama (auth `{status,data}`; cs **flat**).
2. Pertahankan path `/api/auth/*` dan `/api/cs/produksi/*`.
3. Satu DB `jfi_db`; `id` signed INT; FK `operator_id` **ON DELETE SET NULL**.
4. JWT HS256 (access 15m, refresh 7d); `permissions` = (role ∪ ALLOW) − DENY.
5. Guard bypass `ADMIN` / `*`; foreman scoping area LHP.
6. Migrasi idempotent + seed.
7. `NONE_OPTION` ("Tidak Ada Pilihan") memaksa note; waktu `HH:MM`.

---

## Kriteria Sukses

Selesai bila checklist di [`spek/backend.md`](./spek/backend.md) §9 **dan**
[`spek/frontend.md`](./spek/frontend.md) §9 terpenuhi, dan aplikasi berjalan
(`npm run dev`) dengan paritas perilaku terhadap aplikasi lama.
