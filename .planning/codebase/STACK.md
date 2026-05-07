# Tech Stack

**Analysis Date:** 2026-05-07

## Runtime & Language

- **Node.js** >= 20.0.0 (enforced via `engines` in root `package.json`)
- **TypeScript** ^5.7.0 (root dev dependency, used across all packages)
- **Strict mode**: enabled globally — `strict: true`, `strictNullChecks: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, `noUnusedLocals: true`, `noUnusedParameters: true`

## Package Manager & Monorepo

- **pnpm** >= 10.0.0 (enforced via `engines`)
- **Workspace config**: `pnpm-workspace.yaml` — `packages/*` pattern, covers `packages/api`, `packages/web`, `packages/cli`
- **Hoisting**: `pnpm.onlyBuiltDependencies` set to `["@prisma/engines", "esbuild", "prisma", "bcrypt"]` — prevents unauthorized build scripts from running
- **Lockfile**: present (committed)
- No Turborepo or Nx — plain pnpm recursive scripts

## Packages

### `packages/api` — `@envguard/api`

- **Framework**: Express ^4.21.0
- **Validation**: Zod ^3.23.0
- **ORM**: Prisma ^6.19.3 (client generated to `src/generated/prisma/`)
- **DB adapter**: `@prisma/adapter-pg` 6.19.3 + `pg` ^8.20.0 (driver adapter mode)
- **Auth**: `jsonwebtoken` ^9.0.3, `bcrypt` ^6.0.0
- **Redis client**: `ioredis` ^5.10.1
- **Rate limiting**: `express-rate-limit` ^8.4.1 + `rate-limit-redis` ^4.3.1
- **Security**: `helmet` ^8.1.0, `cors` ^2.8.6
- **Logging**: `pino` ^10.3.1 + `pino-http` ^11.0.0 + `pino-pretty` ^13.1.3
- **API docs**: `swagger-jsdoc` ^6.2.8 + `swagger-ui-express` ^5.0.1
- **Env loading**: `dotenv` ^16.6.1
- **IDs**: `uuid` ^14.0.0
- **Build**: `tsc` (outputs to `dist/`)
- **Dev runner**: `tsx` ^4.19.0 (`tsx watch src/index.ts`)
- **Testing**: `vitest` ^4.1.5 + `supertest` ^7.2.2
- **Entry point**: `packages/api/src/index.ts`
- **tsconfig**: extends root, `module: NodeNext`, `moduleResolution: NodeNext`, path alias `@/*` → `./src/*`, `outDir: dist`
- **Type**: `"type": "module"` (ESM)

### `packages/web` — `@envguard/web`

- **Framework**: React ^19.0.0 + react-dom ^19.0.0
- **Routing**: react-router-dom ^7.0.0
- **State management**: Zustand ^5.0.12 (with `persist` middleware)
- **Server state**: @tanstack/react-query ^5.100.6
- **HTTP client**: axios ^1.15.2 (with JWT refresh interceptor)
- **Forms**: react-hook-form ^7.74.0 + @hookform/resolvers ^5.2.2
- **Validation**: Zod ^3.25.76
- **UI components**: Radix UI primitives (alert-dialog, avatar, checkbox, dialog, dropdown-menu, label, popover, scroll-area, select, separator, slot, switch, tabs, toast, tooltip — all @radix-ui/react-*)
- **Styling**: Tailwind CSS ^4.2.4 + `@tailwindcss/vite` ^4.2.4 (v4 Vite plugin) + `autoprefixer` ^10.5.0 + `postcss` ^8.5.12
- **Utility**: `class-variance-authority` ^0.7.1, `clsx` ^2.1.1, `tailwind-merge` ^3.5.0
- **Icons**: `lucide-react` ^1.14.0
- **Date formatting**: `date-fns` ^4.1.0
- **Build**: Vite ^6.0.0 + `@vitejs/plugin-react` ^4.3.0
- **Entry point**: `packages/web/src/main.tsx`
- **tsconfig**: extends root, `module: ESNext`, `moduleResolution: Bundler`, `jsx: react-jsx`, `noEmit: true`, path alias `@/*` → `./src/*`
- **Type**: `"type": "module"` (ESM)

### `packages/cli` — `envguard` (binary)

- **CLI framework**: commander ^12.1.0
- **HTTP client**: Node.js native `fetch` (no axios)
- **Terminal UX**: `chalk` ^5.6.2, `ora` ^8.2.0 (spinners)
- **Browser open**: `open` ^10.2.0
- **Validation**: Zod ^3.23.0
- **Build**: `tsup` ^8.5.1 (bundles to `dist/index.js`)
- **Dev runner**: `tsx` ^4.19.0 (`tsx watch src/index.ts`)
- **Testing**: `vitest` ^4.1.5
- **Binary name**: `envguard` → `./dist/index.js`
- **Entry point**: `packages/cli/src/index.ts`
- **tsconfig**: extends root, `module: NodeNext`, `moduleResolution: NodeNext`, path alias `@/*` → `./src/*`, `outDir: dist`
- **Type**: `"type": "module"` (ESM)
- **Engines**: Node >= 18.0.0

## Database

- **Database**: PostgreSQL 16 (via Docker `postgres:16-alpine`)
- **ORM**: Prisma 7 / ^6.19.3
  - Schema: `packages/api/prisma/schema.prisma`
  - Generated client output: `packages/api/src/generated/prisma/` (committed)
  - Driver adapter: `@prisma/adapter-pg` + `pg` Pool (not default Prisma engine)
  - Preview feature: `driverAdapters` enabled in generator block
  - Connection: `DATABASE_URL` env var
- **Migrations**: `prisma migrate dev` (requires live DB)
- **Prisma config**: No `prisma.config.ts` present — datasource URL read directly from env in schema
- **Models**: User, Team, TeamMember, Project, Environment, Secret, SecretVersion, AuditLog, PersonalAccessToken, ShareLink, RefreshToken (12 models total)
- **ID strategy**: `cuid()` via Prisma default

## Auth

- **JWT**: `jsonwebtoken` ^9.0.3
  - Access tokens: short-lived (default 15m, `JWT_ACCESS_EXPIRES_IN` env)
  - Refresh tokens: 7-day rotation; stored hashed (SHA-256) in DB as `RefreshToken` records
  - Secret: `JWT_SECRET` env var
- **PAT (Personal Access Token)**: raw token hashed with SHA-256 via Node.js `crypto.createHash`, stored in `personal_access_tokens` table
- **Password hashing**: `bcrypt` ^6.0.0
- **Auth middleware** (`packages/api/src/middleware/authenticate.ts`):
  - `authenticate` — JWT-only
  - `authenticateWithPat` — PAT-only (DB lookup)
  - `authenticateAny` — tries JWT first, falls back to PAT
- **Web token storage**: `localStorage` (`access_token`, `refresh_token`); Zustand auth store persists `user` + `team` to `localStorage` via `zustand/middleware`

## Encryption

- **Algorithm**: AES-256-GCM
- **Implementation**: Node.js built-in `crypto` module — no external encryption library
- **Source**: `packages/api/src/lib/crypto.ts`
- **Key derivation**: PBKDF2-SHA256, 100,000 iterations, 32-byte output — derives per-deployment key from `MASTER_ENCRYPTION_KEY` env var (64 hex chars)
- **IV**: 96-bit (12-byte) random IV per encryption via `crypto.randomBytes(12)`
- **Auth tag**: 16-byte GCM auth tag prepended to ciphertext, stored as hex in `encryptedValue` column
- **IV storage**: separate `iv` column in `Secret` and `SecretVersion` tables (hex string)
- **Token hashing**: SHA-256 via `createHash` for PATs and refresh tokens
- **Timing-safe comparison**: `crypto.timingSafeEqual` for token comparison

## Dev Tooling

### Linter

- **ESLint** ^9.0.0 with flat config (`eslint.config.js` at project root)
- **Plugins**: `@typescript-eslint/eslint-plugin` ^8.0.0, `eslint-plugin-import` ^2.31.0, `eslint-config-prettier` ^10.0.0
- **Key rules**: `no-explicit-any: error`, `consistent-type-imports: error`, `no-floating-promises: error`, `await-thenable: error`, `no-console: warn`
- **Import ordering**: enforced alphabetically with `newlines-between: always` across 7 groups (builtin, external, internal, parent, sibling, index, type)

### Formatter

- **Prettier** ^3.4.0
- **Config** (`.prettierrc`): `semi: true`, `singleQuote: false`, `printWidth: 100`, `tabWidth: 2`, `trailingComma: all`, `endOfLine: lf`

### TypeScript Base Config

- **Root tsconfig** (`tsconfig.json`): `target: ES2022`, `module: NodeNext`, `moduleResolution: NodeNext`, `isolatedModules: true`, `resolveJsonModule: true`, `esModuleInterop: true`, `sourceMap: true`, `declaration: true`, `declarationMap: true`
- Per-package configs extend root and set `outDir`, `rootDir`, and `paths`

### Docker

- **Dev** (`docker-compose.yml`): PostgreSQL 16-alpine on port `${POSTGRES_PORT:-16710}:5432`, Redis 7-alpine on `${REDIS_PORT:-28082}:6379`, API service built from `packages/api/Dockerfile`
- **Prod** (`docker-compose.prod.yml`): same services, Redis password-protected, API image pulled from `${API_IMAGE:-envguard-api:latest}`, API port bound to `127.0.0.1` only

## Scripts

### Root-level (`package.json`)

```bash
pnpm dev          # pnpm --parallel run dev (all packages)
pnpm build        # pnpm --recursive run build
pnpm test         # pnpm --recursive run test
pnpm lint         # eslint . --ext .ts,.tsx
pnpm lint:fix     # eslint . --ext .ts,.tsx --fix
pnpm format       # prettier --write .
pnpm format:check # prettier --check .
pnpm typecheck    # pnpm --recursive run typecheck
pnpm clean        # recursive clean + rm -rf node_modules
```

### Per-package scripts

| Script | api | web | cli |
|---|---|---|---|
| `dev` | `DOTENV_CONFIG_PATH=../../.env tsx watch src/index.ts` | `vite` | `tsx watch src/index.ts` |
| `build` | `tsc -p tsconfig.json` | `tsc -p tsconfig.json && vite build` | `tsup` |
| `start` | `node dist/index.js` | — | — |
| `typecheck` | `tsc --noEmit` | `tsc --noEmit` | `tsc --noEmit` |
| `test` | `vitest run` | — | `vitest run` |
| `test:watch` | `vitest` | — | `vitest` |
| `clean` | `rm -rf dist *.tsbuildinfo` | `rm -rf dist *.tsbuildinfo` | `rm -rf dist *.tsbuildinfo` |

---

*Stack analysis: 2026-05-07*
