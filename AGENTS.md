<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# JFI — Sistem Tracking Produksi (Next.js)

Satu aplikasi Next.js 16 (App Router) + React 19 + Prisma 7 di atas **satu database Postgres/Neon**.
Menggantikan 4 repo lama (`auth-backend`, `csServices`, `dashboard`, `production-entry-website`).
UI copy berbahasa Indonesia. Lihat [README.md](./README.md) untuk gambaran produk; dokumen ini untuk cara kerja nyata di kode.

## Perintah

```bash
npm run dev        # dev server (http://localhost:3000)
npm run typecheck  # tsc --noEmit
npm run lint       # eslint (tanpa argumen file)
npm run test       # Vitest: unit test endpoint API (TANPA database)
npm run verify     # uji logika murni, TANPA database
```

`npm run build` **tidak butuh DB**, tetapi butuh env dummy: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`.

**Jangan** menjalankan `npx prisma` — ia menarik versi prerelease dan memblokir prompt. Pakai `.\node_modules\.bin\prisma` atau `npm run prisma:*`.

Gate standar sebelum menyatakan tugas selesai: `typecheck` → `lint` → `test` → `verify` → `build`.

## Arsitektur (batas yang penting)

```
app/api/**        Route Handlers          — 1 file per path; SEMUA export `runtime = "nodejs"`
lib/api-wrapper.ts withApi()              — bootstrap, rate limit, error mapping, logging
lib/{auth,produksi,lhp,validation}/       — UTIL (repo data-access, murni/derive, zod) — BUKAN service
lib/prisma*.ts + prisma/schema.prisma     — data access (Prisma Client)
lib/client/**                             — HANYA browser ("use client"); fetch + session + katalog UI
components/{dashboard,entry}/**            — komponen presentasional
```

**Business logic ada di route handler dan domain helper terarah** — 6 modul produksi
(`app/api/cs/produksi/{module}/route.ts`, `[id]/route.ts`, dan `export/route.ts`)
memakai shared handler builder di `lib/produksi/produksi.handlers.ts` dengan tetap menjaga
file `route.ts` konkret per path. `lib/**` berisi repo (query Prisma), handler builder
produksi, validasi zod, auth primitif (jwt/password/guard), konstanta, dan fungsi murni
(calc/kode/efficiency/normalisasi). TIDAK ADA `*.service.ts` — jangan buat baru.

Alur backend: `route handler → validasi zod → guard → repo → (util murni)`.

## Unit test endpoint (Vitest)

`npm run test` menjalankan `tests/**/*.test.ts` (TANPA database). Pola:

- Handler dipanggil **langsung** dengan `Request` sintetis (`tests/helpers/request.ts`), bukan lewat HTTP.
- `params` route ada di **argumen ke-2** handler (`{ params: { module, id } }`) — bukan dari URL.
- `tests/setup.ts` mengisi env dummy + mem-`vi.mock("@/lib/bootstrap")` supaya migrate/seed tidak jalan.
- Token dibuat dgn `signAccessToken` **asli** (`tests/helpers/auth.ts`) sehingga `authenticate()` diuji nyata.
- Mock **repo/util** per-domain (mis. `vi.mock("@/lib/produksi/produksi.repo")`, `@/lib/lhp/lhp-master.repo`,
  `@/lib/auth/auth.repo`). Repo/DB di-mock, guard + zod diuji nyata. Modul produksi diimpor per
  `route.ts` konkret (mis. `import(`@/app/api/cs/produksi/${slug}/route`)`) — tidak ada factory.
- **PENTING**: `vi.clearAllMocks()` di `beforeEach` menghapus implementasi yang diset di dalam
  `vi.mock(...)` (mis. `mockResolvedValue`). Set ulang default mock di `beforeEach`, jangan hanya di mock factory.
- Assertion envelope di `tests/helpers/envelope.ts`: `expectCsOk` menolak adanya `status`, `expectAuthOk`
  mewajibkannya. Ini menjaga kontrak dua envelope.
- Setiap endpoint diuji: 401 tanpa token, 403 tanpa izin/area rule, 400 validasi, 200/201 sukses,
  plus `GET /api/cs/produksi/{module}/{id}` **tanpa handler (405 by design)**.

## Aturan kontrak yang TIDAK boleh diregresikan

1. **Dua envelope respons yang sengaja berbeda.** Auth `/api/auth/**` = `{ status, data, message?, pagination? }`;
   CS `/api/cs/**` = **flat** `{ data, pagination }` / `{ message }` **tanpa `status`**. Error pun sama:
   auth punya `status`, CS tidak. Bentuk ini dirakit di `lib/api-wrapper.ts` (`emitAuthError` vs `emitCsError`).
2. **`{ envelope: "cs" }` wajib eksplisit**; default `withApi` adalah `"auth"`.
3. **`GET /api/cs/produksi/{module}/{id}` memang tidak ada** (hanya `PUT`/`DELETE`) → `405` by design.
4. **`POST` produksi membalas `201` dengan `{ message }` saja** — bukan baris baru. Untuk dapat `id`, lakukan list ulang.
5. **Penamaan field terbelah**: produksi/LHP = `camelCase`; auth = `snake_case` (`full_name`, `role_name`, `created_at`, `is_active` 0/1).
6. `jamProduksi` bersatuan **MENIT** (disengaja); `jamKerja` jam.
7. **DJG & GNM tidak ikut LHP**; area LHP hanya `RING_1|RING_2|RING_3|SE`.
8. `NONE_OPTION` (`"Tidak Ada Pilihan"`) **memaksa** kolom catatan pasangannya terisi.

## Otorisasi = berbasis RULE, bukan role

Satu role `FOREMAN`; hak akses per area disimpan sebagai **rule** `production:<area-slug>:<action>`
(`ring-1|ring-2|ring-3|se|djg|gnm` × `access|read|create|update|delete|manage`), dibangun via
`areaPermission()` di `lib/constants.ts` dan diberikan per user sebagai `user_permission_overrides`.

- `requirePermission(user, ...codes)` — ADMIN / `*` bypass; else 403.
- `requireAreaRule(user, area, action)` — `create|update|delete` juga menerima `<area>:manage`.
- **Mutasi modul produksi (`POST`/`PUT`/`DELETE`) digate HANYA oleh area rule**, bukan permission global.
  Jangan pasang `requirePermission(PRODUCTION_ENTRY_CREATE/UPDATE/DELETE)` di route modul produksi
  (`app/api/cs/produksi/{module}/route.ts` dan `{module}/[id]/route.ts`) — permission `production:entry:*`
  itu untuk pintu masuk area `/entry`, bukan izin per-modul. Server & client wajib memakai rule yang sama;
  kalau beda, tombol muncul tapi simpan 403 (atau sebaliknya tombol hilang padahal izin ada). Contoh:
  `ProductionModuleView` pakai `hasAreaRule(user, areaCode, "update"|"delete")` dengan `areaCode` dari
  `DASHBOARD_MODULES` (slug ≠ code).
  `GET` list tetap `requirePermission(DASHBOARD_ACCESS)` + area `read`.
- `scopedArea(user)` mengembalikan area tunggal pemilik rule, atau `undefined` (admin/multi-area).
  Pola baca area-gated: `requirePermission(DASHBOARD_ACCESS)` lalu pin ke `scopedArea`, atau
  `enforceModuleArea` area yang diminta. Contoh kanonik: `app/api/cs/produksi/dashboard/stats/route.ts`.
- **JANGAN** mengembalikan pemetaan role→area. Role `FOREMAN_RING_1…FOREMAN_GNM` sudah dikonsolidasi ke
  `FOREMAN` + ALLOW override per area (`prisma/migrations/20261007020000_consolidate_foreman_roles/`).
- Admin bypass: `role_name === "ADMIN"` **atau** `permissions.includes("*")`.

## Prisma 7 (banyak jebakan)

- **Tanpa Rust engine** → driver adapter wajib; `lib/prisma.ts` memakai `PrismaPg` + singleton `globalThis.__jfiPrisma`
  dan mengekspor `prisma` sebagai **Proxy** (aman di-import saat build; koneksi terjadi saat query pertama).
- **URL tidak ada di `schema.prisma`**; ia di `prisma.config.ts` (`DIRECT_URL ?? DATABASE_URL`). Migrasi butuh
  koneksi **direct** (bukan pooler) karena advisory lock.
- Database = **Postgres**. Jangan menulis asumsi MySQL. Tipe: `TINYINT(1)→Boolean`, `TINYINT→SmallInt` (shift),
  `TIME→@db.Time(0)`, `DECIMAL(10,6)→Decimal` (baca `st` dengan `.toNumber()`).
- **`select` + `include` dilarang bersamaan** (PrismaClientValidationError). Gabungkan ke dalam `select`.
- Delegate produksi tidak bisa diindeks string → pakai `lib/prisma-delegates.ts` (`DELEGATE_NAME`, `moduleDelegate`,
  `toPrismaData`). `toPrismaData` mengubah payload snake_case → camelCase dan meng-coerce `"HH:MM"` → `Date`.
- Migrasi+seed berjalan **lazy pada request pertama tiap proses** (`lib/bootstrap.ts`, dilewati bila env DB kosong).
  Seed **idempoten**; seed kode/alias dijaga hitungan baris per area → **jangan** menambah mekanisme marker.
- **`.partial()` dilarang pada schema ber-`superRefine()`** — zod v4 **throw saat module load** sehingga route 500.
  Pola benar: `baseShape` polos → `create = base.superRefine(...)`, `update = base.partial()`.

## Frontend

- **Tailwind v3.4.x** (bukan v4). Token (`shadow-card/lifted/pop`, `animate-rise/fade-in/scale-in`, `ease-out-soft`)
  ada di **`tailwind.config.ts` `theme.extend`**, bukan di CSS. Isi `globals.css` adalah `@tailwind base/components/utilities`
  + `@layer components`. Komentar "Tailwind v4" di header `globals.css` **salah** — abaikan.
- Dua bahasa desain terpisah: **dashboard** (slate, `card-panel`, `btn btn-*`, `control`, `field`, `table-*`, `bg-slate-50`)
  dan **entry** (zinc/near-black, `card`, `input-field`, `entry-btn-*`, `bg-[#F9F9F9]`, `max-w-2xl`, judul `font-serif`).
  Jangan mencampur keduanya dalam satu layar.
- `components/dashboard/ui/Dialog.tsx` menyediakan API **imperatif** (`confirmDialog`/`alertDialog`/`promptDialog`)
  **dan** deklaratif (`Modal`, `ConfirmDialog`).
- `DataTable` butuh prop `server.fetcher({search,dateFrom,dateTo,page,pageSize})` yang mengembalikan `{data,pagination}`.
- Entry form primitives memakai prop seragam `{label, value, onChange, required?, error?, hint?, fullWidth?}`;
  `TimeTracker` memakai `timeStart/timeEnd/onChangeStart/onChangeEnd` (bukan `start/end/onChange`).
- Ikon dashboard menerima **komponen Lucide**, bukan node (`icon={Disc}`).
- Client fetch terpusat di `lib/client/api/http.ts` (`authedFetch` + single-flight refresh 401 via HTTP-only cookie).
  Auth browser memakai HTTP-only cookies (`jfi_access_token`, `jfi_refresh_token`) dengan `proxy.ts` + Server Layouts;
  API route tetap backward-compatible dengan header `Authorization: Bearer`. Semua file `lib/client/**` adalah `"use client"`.

## Jebakan yang berulang

- **Jangan bunuh server 9router**: ada proses 9router terpisah di port `20129` yang bisa ikut mati bila kamu menghentikan proses Node/Next.js secara sembarangan. Hentikan **hanya** PID dev server (cek `Get-NetTCPConnection -LocalPort 3000`), jangan `Stop-Process -Name node` massal.
- **TurboPack cache basi**: typecheck+lint lolos tetapi dev melaporkan "module not found / export doesn't exist" →
  kill server, `Remove-Item .next -Recurse -Force`, start ulang. Jangan ubah source.
- **`react-hooks/set-state-in-effect`**: jangan `setState` sinkron di body effect; tunda dengan `setTimeout(..., 0)`.
- **Spinner macet**: jangan `setLoading(true)` manual di handler; panggil `void load()` (loader adalah `useCallback`).
- **Delegasi `load`**: efek tidak re-fire bila dependensi tidak berubah — panggil loader langsung dari handler.
- **Kolom `created_at` ambigu**: kualifikasi `e.created_at` pada semua query ber-JOIN.
- **Dev server mudah mati**: jalankan detached (`Start-Process cmd.exe "/c npm run dev > .next-dev.log 2>&1"`),
  lalu hitung error hanya setelah baris `✓ Ready in` terakhir (log bisa memuat sisa sesi lama).
- **Scripts `tsx` mandiri tidak memuat `.env`** — impor `scripts/load-env.ts` lebih dulu.
- Jangan pernah mengedit source dengan `-replace`/`Replace()` PowerShell (pernah merusak file). Pakai tool edit file.

## graphify (knowledge graph)

Repo ini punya knowledge graph di **`graphify-out/`** (`graph.json`, `GRAPH_REPORT.md`, `graph.html`).
Grafnya persisten antar sesi dan jauh lebih murah daripada membaca file satu per satu.

- **Tanya soal codebase dulu ke graf, bukan grep.** Pakai `/graphify query "<pertanyaan>"` (BFS,
  konteks luas) atau `--dfs` untuk melacak satu jalur. `graphify explain "<node>"` untuk penjelasan
  satu konsep; `graphify path "A" "B"` untuk jalur terpendek antar dua konsep.
- **Setelah mengubah kode/dokumen, jalankan `/graphify update`** (inkremental; hanya file baru/berubah
  yang diekstrak ulang). Untuk rebuild penuh pakai `/graphify .`.
- **Jangan** mengarang edge atau mengedit `graph.json`/`GRAPH_REPORT.md` dengan tangan — semuanya
  dihasilkan pipeline. Angka token & skor cohesion apa adanya, jangan disembunyikan.
- Graph ini hanya mencakup **repo ini**; jangan jadikan sumber kebenaran untuk hal di luar kode
  (mis. data produksi nyata atau tabel DB live).
- Hook auto-rebuild (opsional, sekali pasang): `graphify hook install` — rebuild setelah tiap
  `git commit` untuk perubahan kode (file doc/gambar tetap perlu `/graphify update` manual).
- Build penuh butuh waktu & token; biasanya cukup `--update`. `graphify-out/` adalah output
  generate — jangan commit `graph.html` bila repo tidak biasa menyimpannya.

## Referensi

- [README.md](./README.md) — ringkasan produk, perintah, catatan operasional.
- [docs/openapi.yaml](./docs/openapi.yaml) — kontrak lengkap 45 operasi API (envelope, permission, rate limit).
- `graphify-out/GRAPH_REPORT.md` — god nodes, surprising connections, pertanyaan yang bisa dijawab graf.
- `node_modules/next/dist/docs/` — dokumentasi Next.js versi terpasang (baca sebelum menulis kode Next).
