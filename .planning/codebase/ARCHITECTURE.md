# Architecture

**Analysis Date:** 2026-05-07

## System Overview

EnvGuard is a pnpm monorepo with three packages that form a hub-and-spoke architecture. The API (`packages/api`) is the single source of truth — it owns the database, performs all encryption/decryption, and enforces all access control. The web app (`packages/web`) and CLI (`packages/cli`) are both clients that communicate exclusively through the REST API. There is no direct database access from web or CLI.

The API is an Express 4 server with a feature-slice directory structure. Each feature owns its router, controller, service, and validation files. Shared infrastructure (Prisma client, Redis, crypto, logger) lives in `packages/api/src/lib/`. Cross-cutting middleware (auth, RBAC, audit, rate limiting, error handling) lives in `packages/api/src/middleware/`.

## Package Responsibilities

**`packages/api`**
- Owns: PostgreSQL database (via Prisma), encryption keys, all business logic
- Exposes: REST API at `/api/*`, Swagger UI at `/api-docs`, health endpoint at `/health`
- Port: `64840` (default)
- Entry: `packages/api/src/index.ts` — connects DB + Redis, starts HTTP server
- App setup: `packages/api/src/app.ts` — Express middleware stack, route mounting, Swagger

**`packages/web`**
- Owns: React SPA, client-side state (Zustand auth store, TanStack Query server cache)
- Communicates: axios client at `packages/web/src/lib/api.ts`, proxied to `/api` via Vite in dev
- Port: `65201` (default via Vite)
- Entry: `packages/web/src/main.tsx` → `packages/web/src/App.tsx` (React Router, QueryClient)
- Auth guard: `packages/web/src/components/layout/AppShell.tsx` — redirects to `/login` if no user in store

**`packages/cli`**
- Owns: local config at `~/.envguard/config.json` (PAT, apiUrl, teamId, currentProject)
- Communicates: native `fetch` wrapper at `packages/cli/src/lib/api.ts`
- Built with: tsup (ESM bundle with `#!/usr/bin/env node` shebang)
- Entry: `packages/cli/src/index.ts` — Commander program with 7 subcommands
- Commands: `login`, `logout`, `whoami`, `projects`, `pull`, `push`, `diff`

## Data Flow

**Standard API Request (JWT auth):**
1. Client sends `Authorization: Bearer <access_token>` header
2. `authenticate` middleware verifies JWT signature, sets `req.user`
3. RBAC middleware (`requireRole`) resolves team from URL params (direct `teamId`, or via project lookup, or via environment lookup), queries `TeamMember`, enforces role weight
4. Controller calls service
5. Service queries Prisma, writes audit log, returns data
6. `errorHandler` middleware catches `AppError` instances and formats JSON error response

**CLI Pull Flow:**
1. CLI reads PAT from `~/.envguard/config.json`
2. `GET /api/teams/:teamId/projects` — finds project by slug
3. `GET /api/projects/:projectId` — resolves environment id
4. `GET /api/environments/:envId/secrets` — fetches decrypted secrets
5. Writes `.env` file locally via `packages/cli/src/lib/dotenv.ts`

**Auth Flow (JWT + Refresh Token Rotation):**
1. `POST /api/auth/register` or `POST /api/auth/login`
   - bcrypt password hash comparison (12 rounds)
   - Issues short-lived access token (15m, JWT signed with `JWT_SECRET`)
   - Creates refresh token: 32-byte random hex stored as SHA-256 hash in `refresh_tokens` table, raw value returned to client
2. Web stores access token in `localStorage` (key: `access_token`), refresh token in `localStorage` (key: `refresh_token`); auth store (Zustand + persist) holds `user` and `team` in localStorage under `envguard-auth`
3. Axios interceptor in `packages/web/src/lib/api.ts` detects 401, calls `POST /api/auth/refresh` with stored refresh token — implements queue to prevent concurrent refresh storms
4. `POST /api/auth/refresh` calls `rotateRefreshToken`: marks old token `revokedAt`, creates new token record, returns new pair. Detecting a revoked token on presentation signals replay/theft — the chain is already invalidated.
5. `POST /api/auth/logout` sets `revokedAt` on the presented refresh token

**PAT Auth Flow (CLI):**
1. CLI `envguard login --token <pat>` stores raw PAT in `~/.envguard/config.json` (mode 0600)
2. All CLI API requests send `Authorization: Bearer <pat>`
3. `authenticateAny` middleware tries JWT first, falls back to `authenticateWithPat`
4. `authenticateWithPat` hashes the raw token with SHA-256, looks up `PersonalAccessToken` record, checks `revokedAt` and `expiresAt`, updates `lastUsedAt`
5. Secrets endpoints use `authenticateAny` to accept both JWT (web) and PAT (CLI)

**Encryption Flow:**
1. Secret value arrives as plaintext in API request body
2. `secrets.service.ts` calls `encrypt(value, masterKey())` from `packages/api/src/lib/crypto.ts`
3. `encrypt`: derives 256-bit key from `MASTER_ENCRYPTION_KEY` via PBKDF2 (100,000 iterations, SHA-256), generates fresh 96-bit random IV per secret, encrypts with AES-256-GCM, prepends 16-byte auth tag to ciphertext, stores both `encryptedValue` (hex) and `iv` (hex) in DB
4. On read: `decrypt(encryptedValue, iv, masterKey())` reverses the process — separates auth tag, runs GCM decipher, verifies auth tag (integrity check)
5. Plaintext value never persists — only `encryptedValue` + `iv` columns in `secrets` table

**Version History Flow:**
1. On `PUT /environments/:envId/secrets/:secretId`: a `$transaction` first snapshots current `encryptedValue` + `iv` into `SecretVersion`, then updates `Secret` with new encrypted value and increments `version` counter
2. Version history endpoint returns metadata only (no decrypted historical values)

**Share Link Flow:**
1. `POST /api/share-links` creates `ShareLink` record with optional bcrypt-hashed PIN
2. Returns unique `token` (cuid) — consumer constructs URL `/share/:token`
3. `GET /api/share/:token` (no auth required) — validates expiry, access count, optional PIN; decrypts and returns secrets
4. Each access increments `accessCount`; link becomes GONE (410) if `maxAccesses` reached or `revokedAt` is set

## Database Schema

**Models and relationships** (source: `packages/api/prisma/schema.prisma`):

```
User
  id           String (cuid, PK)
  email        String (unique, indexed)
  name         String
  passwordHash String
  → teamMemberships: TeamMember[]
  → auditLogs: AuditLog[]
  → secretVersions: SecretVersion[]
  → accessTokens: PersonalAccessToken[]
  → shareLinks: ShareLink[]
  → refreshTokens: RefreshToken[]

Team
  id    String (cuid, PK)
  name  String
  slug  String (unique, indexed)
  → members: TeamMember[]
  → projects: Project[]
  → auditLog: AuditLog[]

TeamMember (composite PK: userId + teamId)
  userId   String → User
  teamId   String → Team
  role     TeamRole (ADMIN | EDITOR | VIEWER, default VIEWER)
  joinedAt DateTime

RefreshToken
  id        String (cuid, PK)
  userId    String → User (cascade delete)
  tokenHash String (unique, SHA-256 of raw token)
  expiresAt DateTime
  revokedAt DateTime? (null = active)

Project
  id     String (cuid, PK)
  teamId String → Team (cascade delete, indexed)
  name   String
  slug   String
  @@unique([teamId, slug])
  → environments: Environment[]

Environment
  id        String (cuid, PK)
  projectId String → Project (cascade delete, indexed)
  name      String
  order     Int (default 0)
  @@unique([projectId, name])
  → secrets: Secret[]
  → shareLinks: ShareLink[]

Secret
  id             String (cuid, PK)
  environmentId  String → Environment (cascade delete, indexed)
  key            String
  encryptedValue String (hex: authTag + ciphertext)
  iv             String (hex, 96-bit)
  version        Int (default 1)
  updatedBy      String (userId, not FK)
  @@unique([environmentId, key])
  → versions: SecretVersion[]

SecretVersion
  id             String (cuid, PK)
  secretId       String → Secret (cascade delete, indexed)
  encryptedValue String
  iv             String
  version        Int
  changedBy      String → User (no cascade)

AuditLog
  id        String (cuid, PK)
  teamId    String → Team (cascade delete)
  userId    String → User (no cascade)
  action    AuditAction (enum, 17 values)
  resource  String (format: "secret:id", "user:id", etc.)
  details   Json?
  ip        String?
  @@index([teamId, createdAt])

PersonalAccessToken
  id         String (cuid, PK)
  userId     String → User (cascade delete, indexed)
  name       String
  tokenHash  String (unique, SHA-256 of raw token with "eg_" prefix)
  lastUsedAt DateTime?
  expiresAt  DateTime?
  revokedAt  DateTime?

ShareLink
  id            String (cuid, PK)
  environmentId String → Environment (cascade delete, indexed)
  createdBy     String → User (no cascade)
  token         String (unique, cuid — URL token)
  pinHash       String? (bcrypt hash of PIN)
  expiresAt     DateTime?
  accessCount   Int (default 0)
  maxAccesses   Int?
  revokedAt     DateTime?
```

**Enums:**
- `TeamRole`: `ADMIN`, `EDITOR`, `VIEWER` — weighted 3/2/1 for RBAC comparison
- `AuditAction`: 17 values covering all mutating operations

## API Surface

All routes mounted under `/api` prefix in `packages/api/src/routes/index.ts`.

**Auth** (`/api/auth/*`) — `packages/api/src/features/auth/auth.router.ts`
- `POST /auth/register` — rate-limited (20/15min), no JWT required
- `POST /auth/login` — rate-limited, no JWT required
- `POST /auth/refresh` — rate-limited, no JWT required
- `POST /auth/logout` — requires JWT
- `GET  /auth/me` — requires JWT

**Teams** (`/api/teams/*`) — `packages/api/src/features/teams/teams.router.ts`
- `POST /teams` — create team (JWT)
- `GET  /teams/:teamId` — get team + members (JWT + VIEWER)
- `GET  /teams/:teamId/members` — list members (JWT + VIEWER)
- `POST /teams/:teamId/members` — invite member (JWT + ADMIN)
- `PATCH /teams/:teamId/members/:userId` — change role (JWT + ADMIN)
- `DELETE /teams/:teamId/members/:userId` — remove member (JWT + ADMIN)

**Projects** (`/api/teams/:teamId/projects/*`) — `packages/api/src/features/projects/projects.router.ts`
- `GET  /teams/:teamId/projects` — list (JWT + VIEWER)
- `POST /teams/:teamId/projects` — create with default envs (JWT + EDITOR)
- `GET  /teams/:teamId/projects/:projectId` — detail (JWT + VIEWER)
- `PATCH /teams/:teamId/projects/:projectId` — rename/reslug (JWT + EDITOR)
- `DELETE /teams/:teamId/projects/:projectId` — delete (JWT + ADMIN)
- Also mounted standalone: `GET|PATCH|DELETE /projects/:projectId` — resolves teamId from project

**Environments** (`/api/projects/:projectId/environments/*`) — `packages/api/src/features/environments/environments.router.ts`
- `POST /projects/:projectId/environments` — create (JWT or PAT + EDITOR)
- `PATCH /projects/:projectId/environments/:envId` — rename/reorder (JWT or PAT + EDITOR)
- `DELETE /projects/:projectId/environments/:envId` — delete (JWT or PAT + ADMIN)

**Secrets** (`/api/environments/:envId/secrets/*`) — `packages/api/src/features/secrets/secrets.router.ts`
- `GET  /environments/:envId/secrets` — list + decrypt all (JWT or PAT + VIEWER)
- `POST /environments/:envId/secrets` — create (JWT or PAT + EDITOR)
- `POST /environments/:envId/secrets/bulk` — upsert up to 500 (JWT or PAT + EDITOR)
- `PUT  /environments/:envId/secrets/:secretId` — update + version snapshot (JWT or PAT + EDITOR)
- `DELETE /environments/:envId/secrets/:secretId` — delete (JWT or PAT + ADMIN)
- `GET  /environments/:envId/secrets/:secretId/versions` — version history (JWT or PAT + VIEWER)

**Audit** (`/api/teams/:teamId/audit-log`) — `packages/api/src/features/audit/audit.router.ts`
- `GET /teams/:teamId/audit-log` — paginated, filterable by userId/action/date range (JWT + VIEWER)

**Tokens** (`/api/tokens/*`) — `packages/api/src/features/tokens/tokens.router.ts`
- `GET  /tokens` — list PATs (JWT)
- `POST /tokens` — create PAT, raw value shown once (JWT)
- `DELETE /tokens/:tokenId` — revoke (JWT)

**Share Links** — `packages/api/src/features/share/share.router.ts`
- `GET  /share-links?environmentId=` — list links (JWT)
- `POST /share-links` — create link (JWT)
- `DELETE /share-links/:linkId` — revoke (JWT)
- `GET  /share/:token` — public access, no auth (rate-limited 30/15min)
- `POST /share/:token` — public access with PIN body, no auth

**Middleware Stack** (in order, `packages/api/src/app.ts`):
1. `helmet()` — security headers
2. `cors()` — configured from `CORS_ORIGIN` env var
3. `express.json({ limit: "1mb" })`
4. `pinoHttp` — request logging (redacts `Authorization` header)
5. `auditMiddleware` — extracts client IP into `req.auditIp`
6. Route-level: `apiRateLimiter` — 300 req/min per user id or IP, backed by Redis
7. Route-level: `authRateLimiter` — 20 req/15min per IP for auth endpoints
8. Route-level: `authenticate` / `authenticateAny` / `authenticateWithPat`
9. Route-level: `requireRole(minRole)` — RBAC
10. `errorHandler` — converts `AppError` to JSON, logs 5xx errors

**RBAC Resolution** (`packages/api/src/middleware/rbac.ts`):
- Direct: reads `req.params.teamId`
- Via project: looks up `Project` by `projectId` param, gets `teamId`
- Via environment: looks up `Environment` (with project join) by `envId` param, gets `teamId`
- Role weights: `ADMIN=3`, `EDITOR=2`, `VIEWER=1` — minimum role checked with numeric comparison

## Key Design Decisions

**Feature-slice structure in API**: Each domain (auth, secrets, environments, etc.) owns its own `router.ts`, `controller.ts`, `service.ts`, and `validation.ts` in `packages/api/src/features/<feature>/`. Controllers are thin — they parse/validate input and call service functions. Services contain all business logic and DB access.

**Prisma client generated into source**: The generated Prisma client lives at `packages/api/src/generated/prisma/` (not `node_modules`). The client is instantiated using the Prisma driver adapter pattern (`@prisma/adapter-pg` + `pg.Pool`) — this is the Prisma 7 architecture using `driverAdapters` preview feature.

**`authenticateAny` on secrets/environments routes**: Secrets and environment endpoints use `authenticateAny` instead of `authenticate` so both JWT (web users) and PAT (CLI users) can access them transparently without two separate route definitions.

**Refresh token stored as hash**: Raw refresh tokens are never persisted — only their SHA-256 hash. Same pattern for PATs. This means a DB breach does not expose usable tokens.

**Rate limiting backed by Redis**: `express-rate-limit` uses `rate-limit-redis` with `ioredis` as the backing store. Three limiters: auth (strict), API (per-user-id), share links (separate bucket).

**No shared types package**: Web types are defined manually in `packages/web/src/types/index.ts` as TypeScript interfaces mirroring the Prisma schema. There is no shared `packages/shared` package yet — types are duplicated between web and API.

**Audit log written inside services**: `writeAuditLog()` is called directly from service functions (not from middleware) because it needs business-level context (teamId, resource identifier) that middleware doesn't have.

**Registration auto-creates team**: `registerUser` in `auth.service.ts` wraps user creation + team creation + team membership (ADMIN role) in a single `$transaction`.
