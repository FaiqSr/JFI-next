<div align="center">

<img src="./public/assets/jfi-logo.png" alt="JFI logo" width="120" height="120" />

# JFI — Sistem Tracking Produksi

**One Next.js app for shop-floor production entry and admin reporting.**
Replaces four legacy services (`auth-backend`, `csServices`, `dashboard`,
`production-entry-website`) with a single backend and a single Postgres database.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io)
[![Postgres](https://img.shields.io/badge/Postgres-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.tech)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)

</div>

---

## What is this?

JFI is an internal production-tracking system. Operators record what a machine
produced on their shift; admins review, export, and audit that data — including
the **LHP** (Laporan Hasil Produksi) report and per-operator / per-machine
efficiency figures.

Everything runs as **one Next.js 16 App Router application** over **one
Postgres (Neon) database**:

| Area | Route | Audience | Contents |
| --- | --- | --- | --- |
| Login | `/login` | Everyone | Shared sign-in |
| Entry | `/entry/*` | Operators | 6 data-entry forms + profile |
| Dashboard | `/dashboard/*` | Admin / foreman | Overview, 6 module tables, LHP, efficiency, master data, users & roles |

## Features

- **Six production modules** — Ring Satu/Dua/Tiga, DJG (*Double Jacket Gasket*),
  SE (*Sealing Element*), GNM (*Gasket Non Metal*) with per-module fields.
- **Rule-based authorization** — a single `FOREMAN` role plus per-area
  `production:<area>:<action>` rules; grants are per user, not per role.
- **LHP reporting** — production report, per-operator and per-machine recap,
  efficiency views, and Excel export.
- **Dashboard** — KPIs, charts, module tables, master-data management
  (LHP codes, machine aliases), user and role administration.
- **Offline-friendly entry** — draft auto-save per form, so a half-filled record
  survives a reload.
- **Hardened API** — dual response envelopes, global + heavy rate limiting,
  Zod validation, structured error mapping.
- **Lazy bootstrap** — migrations and idempotent seed run on the first request,
  so a fresh environment self-installs.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Node runtime) |
| UI | React 19, Tailwind CSS 3.4, Chart.js, Lucide icons |
| Data | Prisma 7 + `@prisma/adapter-pg` over Postgres (Neon) |
| Auth | JWT HS256 (`jsonwebtoken`) + `bcryptjs` hashing |
| Validation | Zod v4 |
| Export | SheetJS (`xlsx`) |
| Tests | Vitest (route-handler unit tests, no database) |

## Getting started

### Prerequisites

- Node.js 20+
- A Postgres database — a [Neon](https://neon.tech) project works out of the box

### 1. Install

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env        # Windows: copy .env.example .env
```

Fill in at minimum:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Neon connection string (`-pooler` host) used by the app |
| `DIRECT_URL` | Direct (non-pooled) URL used by Prisma migrations |
| `JWT_ACCESS_SECRET` | Access-token signing key |
| `JWT_REFRESH_SECRET` | Refresh-token signing key |

Generate strong secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

For a fully containerized local environment, start the application and
PostgreSQL services from [`compose.yml`](./compose.yml):

```bash
docker compose up -d --build
```

The Compose file uses these local connection values internally:

```dotenv
DATABASE_URL=postgresql://jfi:jfi@localhost:5432/jfi
DIRECT_URL=postgresql://jfi:jfi@localhost:5432/jfi
```

Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `.env` before starting the
containerized app. To run only PostgreSQL while developing Next.js on the
host, use `docker compose up -d postgres`.

Stop the services with `docker compose down`; add `-v` only when the local
database volume should also be removed.

### 3. Run

```bash
npm run dev                 # http://localhost:3000
```

Migrations and the idempotent seed run automatically on the first API request.
Log in with the seeded admin account (**`admin` / `admin12345`**) and change the
password immediately — or set `SEED_ADMIN_*` in `.env` before the first request.

> [!NOTE]
> Because it is a single app, there is no longer any `JWT_ACCESS_SECRET`
> mismatch between services — the old four-repo failure mode is gone.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (runs `prisma generate` first) |
| `npm run start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run test` | Vitest route-handler tests (no database) |
| `npm run verify` | Pure-logic checks: LHP, shift, KODE, efficiency (no database) |
| `npm run migrate` | Manual migrate + seed (optional) |
| `npm run prisma:status` | Show migration status |

`npm run build` needs no database, but it does need dummy values for
`DATABASE_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`.

> [!WARNING]
> Do not run `npx prisma` — it can pull a prerelease. Use
> `.\node_modules\.bin\prisma` or the `npm run prisma:*` scripts instead.

Before declaring a task done, run the standard gate:

```bash
npm run typecheck && npm run lint && npm run test && npm run verify && npm run build
```

## Architecture

```
app/
├── api/
│   ├── auth/**                  # account, session, roles, permissions
│   ├── cs/produksi/**           # 6 modules, dashboard, LHP, efficiency, masters
│   └── health                   # liveness probe
├── entry/                       # operator area (6 forms + profile)
└── dashboard/                   # admin area (overview, modules, LHP, master, users)
lib/
├── api-wrapper.ts              # withApi(): bootstrap, rate limit, error mapping
├── prisma.ts / prisma-delegates.ts
├── auth/                       # jwt, password, guard, repo
├── produksi/                   # data-access repo
├── lhp/                        # pure logic: calc, kode, shift, efficiency
├── validation/                 # Zod schemas
├── client/                     # browser-only: fetch, session, module metadata
└── seed/                       # idempotent seed data
prisma/
├── schema.prisma               # 16 tables
└── migrations/
```

Business logic lives **directly in the route handlers** — there are no
`*.service.ts` files or route factories. `lib/**` contains only utilities:
repositories (Prisma queries), Zod schemas, auth primitives, constants, and pure
functions. The backend flow is:

```
route handler → Zod validation → guard → repo → (pure util)
```

### API surface

Two intentionally distinct response contracts, assembled in `lib/api-wrapper.ts`:

| Group | Paths | Success shape | Error shape |
| --- | --- | --- | --- |
| Auth | `/api/auth/**` | `{ status, data, message?, pagination? }` | includes `status` |
| CS | `/api/cs/**` | flat `{ data, pagination }` or `{ message }` | no `status` |

The full contract — every operation, envelope, permission, and rate-limit class —
is documented in [`docs/openapi.yaml`](./docs/openapi.yaml).

## Authorization model

One `FOREMAN` role; access is granted through **rules**, not roles. A rule looks
like `production:<area>:<action>` where `<area>` is one of
`ring-1 | ring-2 | ring-3 | se | djg | gnm` and `<action>` is
`access | read | create | update | delete | manage`. Rules are built with
`areaPermission()` in `lib/constants.ts` and assigned per user as
`user_permission_overrides`.

- `requirePermission(user, ...codes)` — `ADMIN` and `*` bypass; otherwise `403`.
- `requireAreaRule(user, area, action)` — `create | update | delete` also accept
  `<area>:manage`.
- Production module mutations are gated **only** by area rules; the
  `production:entry:*` permissions gate the `/entry` landing area, not each
  module. Server and client must use the same rule, or a visible button will
  fail with `403`.
- Reads are gated by `requirePermission(DASHBOARD_ACCESS)` plus the area `read`
  rule; `scopedArea(user)` pins a single-area foreman to their area.

<details>
<summary><strong>Contract rules that must not regress</strong></summary>

1. **Two envelopes** — auth includes `status`, CS does not. Never unify them.
2. **External paths** `/api/auth/*` and `/api/cs/produksi/*` are preserved.
3. **One database** (Postgres/Neon); `id` is a signed `INT`; FK
   `operator_id → users(id)` is `ON DELETE SET NULL` (deleting a user must not
   delete production data).
4. **JWT HS256** — access `{ sub, username, role_id, role_name, permissions[] }`
   (15m), refresh `{ sub }` (7d); `permissions = (role ∪ ALLOW) − DENY`.
5. **Guard bypass** when `role_name === 'ADMIN'` or `permissions` includes `*`.
6. `GET /api/cs/produksi/{module}/{id}` does not exist by design → `405`.
7. `POST /api/cs/produksi/{module}` returns `201` with `{ message }` only — list
   again to obtain the new `id`.
8. **Field casing is split** — production/LHP use `camelCase`; auth uses
   `snake_case` (`full_name`, `role_name`, `created_at`, `is_active` 0/1).
9. `jamProduksi` is in **minutes** (deliberate); `jamKerja` is in hours.
10. **DJG & GNM are excluded from LHP**; LHP covers `RING_1 | RING_2 | RING_3 | SE`.
11. `NONE_OPTION` (`"Tidak Ada Pilihan"`) **forces** its paired note to be filled.

</details>

## Testing

```bash
npm run test        # route-handler unit tests
npm run verify      # pure-logic checks
```

Vitest calls route handlers **directly** with synthetic `Request` objects — no
HTTP server and no database. `tests/setup.ts` injects dummy env vars and mocks
`@/lib/bootstrap`; repositories and external data access are mocked per domain,
while guards and Zod validation are exercised for real. Each endpoint is covered
for `401`, `403`, `400`, and the success path.

<details>
<summary><strong>Notes for contributors</strong></summary>

- `vi.clearAllMocks()` in `beforeEach` wipes implementations set inside
  `vi.mock(...)` — re-set default mocks in `beforeEach`, not only in the factory.
- Route `params` arrive in the handler's **second argument**
  (`{ params: { module, id } }`), not parsed from the URL.
- `expectCsOk` rejects a `status` field; `expectAuthOk` requires it — this keeps
  the two envelopes honest.
- Prisma 7 has no Rust engine: `lib/prisma.ts` uses the `PrismaPg` adapter and
  exports a lazy `Proxy`, so importing the client during build is safe.
- `select` and `include` cannot be combined in one Prisma query.
- `.partial()` cannot be called on a Zod schema with `superRefine()` (Zod v4
  throws at module load). Use `baseShape → superRefine → partial`.

</details>

## Deployment

The app deploys to Vercel. `npm run vercel-build` runs `prisma generate`,
`prisma migrate deploy`, then `next build`. Set `DATABASE_URL` and `DIRECT_URL`
(multi-region / Neon is supported) plus the JWT secrets in the project
environment. A helper script lives at `scripts/deploy-vercel.sh`.

## Project layout reference

| Path | What it is |
| --- | --- |
| [`AGENTS.md`](./AGENTS.md) | Working conventions and pitfalls for this repo |
| [`docs/openapi.yaml`](./docs/openapi.yaml) | Full API contract |
| `graphify-out/` | Generated knowledge graph of the codebase |

> [!TIP]
> This repo ships a knowledge graph in `graphify-out/`. Ask the graph about the
> codebase before grepping — `/graphify query "<question>"` — and run
> `/graphify update` after changing code or docs.
