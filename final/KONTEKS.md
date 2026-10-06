# Konteks — Aplikasi JFI (Next.js)

> Dokumen konteks bersama untuk implementasi. **Ringkas** — hanya hal yang perlu
> diketahui sebelum membaca spesifikasi. Detail teknis ada di [`spek/backend.md`](spek/backend.md),
> [`spek/frontend.md`](spek/frontend.md), dan dokumen di [`referensi/`](referensi/).

---

## 1. Apa ini

Sistem **tracking produksi manufaktur JFI** (pencatatan & monitoring lembar kerja
produksi + laporan LHP). Saat ini tersebar di **4 repo** (git submodule):

| Repo | Peran | Teknologi |
|---|---|---|
| `csServices` | API produksi + LHP | Express 5 + TS + MySQL |
| `auth-backend` | user, role, permission, JWT | Express 5 + TS + MySQL |
| `dashboard` | Web admin (analitik, LHP, master) | React 19 + Vite SPA |
| `production-entry-website` | Web entry operator | React + Vite SPA |

**Target:** konsolidasi menjadi **satu aplikasi Next.js** (website).

> **Catatan:** repo `JFI-mobile-app` (Expo/React Native) **tidak** ikut dimigrasikan —
> ini aplikasi native terpisah, bukan bagian dari website Next.js. Fitur entry-nya
> sudah tercakup oleh area `/entry` di web.

## 2. Bentuk target

- **Satu backend** (Route Handlers) di atas **satu database** MySQL `jfi_db` (16 tabel).
- **Satu frontend** dengan **dua area**: `/dashboard/*` (admin) + `/entry/*` (operator).
- **Satu auth JWT** (access + refresh) + permission code.

## 3. Terminologi & fakta penting

| Istilah | Arti |
|---|---|
| **Worksheet** | Satu form input per area: Ring 1/2/3, SE, DJG, GNM. |
| **LHP** | Laporan Hasil Produksi — hanya area **RING_1/2/3/SE** (DJG & GNM tidak ikut). |
| **Kode** | Master `cs_kode_lhp` (PK komposit `area,kode,size_norm,proses`). |
| **Mesin alias** | Master `cs_mesin_alias` (PK `area,jobdesc_norm`) — peta jobdesc→mesin. |
| **Foreman** | Role per-area (`FOREMAN_RING_1`…`FOREMAN_DJG`); hanya menggating baca LHP. |
| **Permission** | Otorisasi berbasis kode (bukan role), bypass `ADMIN`/`*`. |

**Fakta yang sering salah diingat:**
- Envelope response **dua gaya**: auth `{status,data}`, cs **flat**.
- `jamProduksi` LHP dalam **MENIT** (bukan jam) — disengaja.
- DJG **tanpa** `shift`/`reject`/stop A–F; SE pakai `noted_material` (bukan `material_noted`).
- Nama kolom & tipe entry **berbeda antar tabel** — jangan diseragamkan.
- `time_start`/`time_end` = `TIME` (jam-of-day); tanggal di `created_at`.

## 4. Hal yang WAJIB dijaga (jangan regress)

1. Kontrak wire tiap endpoint (envelope, status, pesan) — klien lama bergantung padanya.
2. Path `/api/auth/*` & `/api/cs/produksi/*`.
3. Klaim JWT & semantik `requirePermission` (ADMIN/`*` bypass).
4. Foreman scoping area.
5. Migrasi idempotent + seed.
6. Hapus user **tidak** menghapus data produksi (`operator_id` → NULL, `nama_operator` tetap).
7. `NONE_OPTION` = `"Tidak Ada Pilihan"` (opsi pertama + memaksa note).
8. Auto-refresh 30s **hanya** stats dashboard.

## 5. Keputusan terbuka (perlu ditentukan sebelum/saat implementasi)

1. **Path API**: pertahankan `/api/cs/produksi/*` & `/api/auth/*` persis, atau rapikan
   (mis. `/api/produksi/*`)? *(Rekomendasi: pertahankan untuk paritas.)*
2. **Auth di browser**: cookie **httpOnly** (lebih aman, SSR-friendly) atau tetap
   Bearer token di localStorage? *(Rekomendasi: httpOnly.)*
3. **Login bersama**: bila user punya **keduanya** (`dashboard:access` +
   `production:entry:access`), default arahkan ke mana? *(Usulan: `/dashboard`.)*
4. **Database**: tetap **dua** skema atau **satu** `jfi_db`? *(Dokumen ini mengasumsikan
   satu `jfi_db` + FK, sesuai permintaan.)*
5. **Deployment**: satu proses Next.js (`next start`) di belakang reverse proxy/tunnel —
   hapus nginx path-map lama.

## 6. Peta dokumen

| Dokumen | Isi |
|---|---|
| [`README.md`](./README.md) | Peta umum & ringkasan 4 repo. |
| [`ARSITEKTUR.md`](referensi/ARSITEKTUR.md) | Arsitektur sistem saat ini (nginx, auth bersama, 2 DB). |
| [`RENCANA-MIGRASI.md`](referensi/RENCANA-MIGRASI.md) | Strategi migrasi bertahap + pemetaan route/endpoint. |
| [`PROMPT-IMPLEMENTASI.md`](./PROMPT-IMPLEMENTASI.md) | Prompt siap pakai untuk meminta implementasi. |
| [`spek/backend.md`](spek/backend.md) | **Spesifikasi backend** (preskriptif). |
| [`spek/frontend.md`](spek/frontend.md) | **Spesifikasi frontend** (preskriptif). |
| [`backend/backend-gabungan.md`](referensi/backend-gabungan.md) | DB gabungan + FK + endpoint. |
| [`backend/csServices.md`](referensi/csServices.md) | API produksi/LHP (detail). |
| [`backend/auth-backend.md`](referensi/auth-backend.md) | Auth/JWT/permission (detail). |
| [`frontend/frontend-gabungan.md`](referensi/frontend-gabungan.md) | Gabungan dua frontend. |
| [`frontend/dashboard.md`](referensi/dashboard.md) | Dashboard (detail). |
| [`referensi/production-entry-website.md`](referensi/production-entry-website.md) | Entry website (detail). |

## 7. Cara memakai dokumen ini

1. Baca **KONTEKS.md** (file ini) — gambaran & keputusan.
2. Jalankan **PROMPT-IMPLEMENTASI.md** — instruksi ke agen/developer.
3. Ikuti **spek/backend.md** lalu **spek/frontend.md** — spesifikasi teknis.
4. Rujuk dokumen di `referensi/` untuk detail payload/response.
