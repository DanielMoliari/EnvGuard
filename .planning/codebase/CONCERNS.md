# Codebase Concerns & Risks

**Analysis Date:** 2026-05-07

---

## Incomplete Implementations

### Password Reset — UI shell with no backend
- **Files:** `packages/web/src/pages/auth/ForgotPasswordPage.tsx` (line 18)
- The form's `onSubmit` sets `sent = true` immediately without making any API call. The "sent" state shows a message: _"Self-hosted password reset is not yet implemented."_
- No `/auth/forgot-password` or `/auth/reset-password` endpoint exists anywhere in the API.
- **Severity:** MEDIUM — visible dead feature in production UI. Users who forget their password have no recovery path beyond manual DB intervention.

### Profile update and password change — UI calls non-existent endpoints
- **Files:** `packages/web/src/pages/UserSettingsPage.tsx` (lines 45–63)
- `onUpdateProfile` calls `PATCH /auth/me` and `onChangePassword` calls `POST /auth/change-password`.
- The auth router (`packages/api/src/features/auth/auth.router.ts`) only registers: `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`. Neither `PATCH /me` nor `POST /change-password` exist.
- **Severity:** HIGH — both Settings page actions will return 404 at runtime. Users cannot update their name or change their password.

### RegisterPage sends `teamName` field that the API silently ignores
- **Files:** `packages/web/src/pages/auth/RegisterPage.tsx` (line 19), `packages/api/src/features/auth/auth.validation.ts`
- The web form collects `teamName`, but the API `registerSchema` strips it (`z.object({ email, name, password })` only). The workspace is always named `${input.name}'s workspace` regardless.
- **Severity:** LOW — UX mismatch, but functionally harmless. The field wastes user attention.

### `SECRET_ACCESSED` audit action is defined but never emitted
- **Files:** `packages/api/prisma/schema.prisma` (line 24), `packages/api/src/features/secrets/secrets.service.ts`
- `AuditAction.SECRET_ACCESSED` exists in the enum and is listed in audit validation/docs, but `listSecrets` and share-link access do not write it to the audit log. Share link access does write `SHARE_LINK_ACCESSED`, but direct API reads of secrets are not audited.
- **Severity:** MEDIUM — compliance gap. Customers using EnvGuard as a secrets manager typically need to audit who read secrets, not just who changed them.

### `timingSafeStringEqual` is defined but never called in production paths
- **Files:** `packages/api/src/lib/crypto.ts` (line 74)
- The function is exported and tested but not imported anywhere in production code. PAT and refresh token comparisons use SHA-256 hashing + Prisma unique lookup (safe), and PIN comparison uses `bcrypt.compare` (safe). The utility is dead code.
- **Severity:** LOW — not a security risk since the comparisons that matter use safe alternatives, but the export is misleading.

---

## Technical Debt

### `pbkdf2Sync` blocks the event loop on every encrypt/decrypt call
- **Files:** `packages/api/src/lib/crypto.ts` (line 21)
- `deriveKey` calls `pbkdf2Sync` with 100,000 iterations on every call to `encrypt()` and `decrypt()`. Because the key is derived from the static `MASTER_ENCRYPTION_KEY`, it is identical every time and is never cached. Under any non-trivial load (e.g., listing 50 secrets triggers 50 synchronous pbkdf2 executions), this will block the Node.js event loop.
- **Fix approach:** Derive the key once at startup or memoize it (the key is constant for a given `MASTER_ENCRYPTION_KEY`). A module-level singleton `const DERIVED_KEY = deriveKey(process.env.MASTER_ENCRYPTION_KEY)` would eliminate all redundant derivations.
- **Severity:** HIGH — latency/throughput blocker for any non-trivial usage.

### `bulkUpsertSecrets` runs N+1 queries per secret inside a loop
- **Files:** `packages/api/src/features/secrets/secrets.service.ts` (lines 131–159)
- For each secret in the batch, the function issues: 1 `findUnique` + (if existing) 1 `$transaction` with `createVersion` + `update` or (if new) 1 `create`. A 500-secret push triggers up to 1,500 individual DB round-trips. No batch insert or `upsert` with `createMany` is used.
- **Fix approach:** Pre-fetch all existing secrets for the environment in one query, then use `prisma.$transaction` with batched `createMany` for new secrets and batched updates for existing ones.
- **Severity:** MEDIUM-HIGH — CLI `push` command will be slow and put high load on Postgres for large env files.

### CLI interactive login stores the short-lived JWT access token, not a PAT
- **Files:** `packages/cli/src/commands/login.ts` (line 75)
- `loginInteractive` writes `token: res.accessToken` to the config. The access token expires in 15 minutes (`JWT_ACCESS_EXPIRES_IN=15m`). The CLI has no refresh logic — after expiry, every API call returns 401 and the user must re-login. This is a serious usability issue for CI/CD contexts.
- PAT login (`--token`) correctly stores a non-expiring token.
- **Fix approach:** Either store the refresh token and implement refresh in the CLI `api.ts` layer, or force interactive users to always generate and use a PAT.
- **Severity:** HIGH — interactive login is effectively broken for any session lasting more than 15 minutes.

### `app.ts` CORS defaults to `*` if `CORS_ORIGIN` is unset
- **Files:** `packages/api/src/app.ts` (line 19)
- `origin: process.env["CORS_ORIGIN"] ?? "*"` allows any origin in development (or any misconfigured deployment). The fallback `"*"` with `credentials: true` is rejected by browsers, so this is partially mitigated, but it is still a permissive default.
- **Severity:** LOW in development, MEDIUM in production if `CORS_ORIGIN` is forgotten.

### No startup env-var validation — failures are lazy and cryptic
- **Files:** `packages/api/src/features/secrets/secrets.service.ts` (lines 7–9), `packages/api/src/features/share/share.service.ts` (lines 9–11)
- `MASTER_ENCRYPTION_KEY` is checked lazily inside `masterKey()` which is called per-request. `JWT_SECRET` is checked at module load time via `requireEnv` in `authenticate.ts`. There is no central startup validation that fails fast with a clear list of missing variables.
- **Fix approach:** Add a `validateEnv()` function called before `app.listen()` that checks all required vars.
- **Severity:** MEDIUM — a missing `MASTER_ENCRYPTION_KEY` in production will not crash startup; it will crash on the first secret request with an unhelpful error.

### `docker-compose.prod.yml` uses `MASTER_KEY` but code uses `MASTER_ENCRYPTION_KEY`
- **Files:** `docker-compose.prod.yml` (line 43), `packages/api/src/features/secrets/secrets.service.ts` (line 7)
- The production compose file passes `MASTER_KEY: ${MASTER_KEY}` to the API container, but the code reads `process.env["MASTER_ENCRYPTION_KEY"]`. This means secrets encryption would be silently broken in the provided prod compose setup.
- Similarly, `docker-compose.prod.yml` line 39 injects `JWT_REFRESH_SECRET` which the code never reads (it uses only `JWT_SECRET`).
- **Severity:** HIGH — production deployment using the provided compose file would have all secret operations fail at runtime.

### `resolveTeamId` is duplicated across multiple service files
- Duplicate implementations exist in `secrets.service.ts` (line 12), `share.service.ts` (unnamed inline), `environments.service.ts` (line 5), and `rbac.ts` (line 13). The RBAC middleware resolves team from project or environment — the services duplicate this logic independently with no shared utility.
- **Severity:** LOW — maintenance burden, not a functional risk.

---

## Security Considerations

### Tokens and refresh tokens stored in `localStorage`
- **Files:** `packages/web/src/stores/auth.store.ts` (lines 21–23), `packages/web/src/lib/api.ts` (lines 11, 43–47)
- Both `access_token` and `refresh_token` are written to `localStorage`. `localStorage` is accessible by any JavaScript running on the page, making both tokens vulnerable to XSS attacks. The Zustand `persist` middleware also serializes `user` and `team` to `localStorage` under key `envguard-auth`.
- Industry best practice for security tools is `httpOnly` cookies for refresh tokens.
- **Severity:** HIGH — given that EnvGuard is a secrets manager, XSS → token theft → full secret exfiltration is a critical attack path.

### Static PBKDF2 salt derived from the master key itself
- **Files:** `packages/api/src/lib/crypto.ts` (lines 17–20)
- The comment reads _"Salt is static per deployment by design."_ The salt is the first 32 chars of `masterKey`, meaning the salt and the key material are the same input. This provides no salt benefit (salt purpose is to prevent rainbow tables across deployments). If two deployments share a master key, they share derived key and salt.
- The per-IV randomness still prevents ciphertext deduplication, so this is not catastrophic, but it weakens the key derivation step.
- **Severity:** MEDIUM — not immediately exploitable, but a correctness concern. Should use a random deployment-specific salt stored separately from the key.

### PIN brute-force window on share link access
- **Files:** `packages/api/src/features/share/share.router.ts` (line 125–126), `packages/api/src/middleware/rateLimiter.ts` (lines 42–48)
- The share link public router applies `shareLinkRateLimiter` (30 req / 15 min) globally, but this is keyed by IP. A 6-digit PIN has 1,000,000 combinations; with 30 attempts per 15 minutes from a single IP, brute-forcing is slow but possible from rotating IPs. No per-token attempt counter exists.
- **Severity:** MEDIUM — PINs provide weak protection without per-link lockout.

### `revokeShareLink` only allows creator to revoke, not team admins
- **Files:** `packages/api/src/features/share/share.service.ts` (lines 111–116)
- The query `where: { id: linkId, createdBy: userId, revokedAt: null }` means only the original creator can revoke a link. A team admin cannot revoke a link created by another member who has left the team.
- **Severity:** MEDIUM — administrative control gap.

### No SIGINT handler — only SIGTERM
- **Files:** `packages/api/src/index.ts` (lines 27–32)
- Graceful shutdown is wired to `SIGTERM` only. In development (`Ctrl+C` sends `SIGINT`), the process exits without disconnecting Prisma/Redis, leaving connections open.
- **Severity:** LOW in production (Docker sends SIGTERM), MEDIUM in development.

---

## Scalability Concerns

### No pagination on any list endpoint
- **Files:** `packages/api/src/features/secrets/secrets.service.ts` (`listSecrets`, no `take`/`skip`), `packages/api/src/features/audit/audit.service.ts`, `packages/api/src/features/projects/projects.service.ts`
- All list queries fetch unlimited rows. An environment with 500 secrets returns all 500, decrypting each synchronously via `pbkdf2Sync`. Combined with the blocking key derivation issue, this is a compounding bottleneck.
- The audit service does have cursor-based pagination per its validation schema; confirm secrets and projects also need it.
- **Severity:** MEDIUM — acceptable at current scale, becomes a problem at ~hundreds of secrets per environment.

### Redis is a hard dependency with no fallback
- **Files:** `packages/api/src/index.ts` (line 16), `packages/api/src/middleware/rateLimiter.ts`
- The server will not start if Redis is unavailable (`redis.ping()` failure exits with code 1). Rate limiting requires Redis. There is no in-memory fallback for development without Redis.
- **Severity:** LOW — docker-compose includes Redis; this is just a setup friction point.

### No caching for RBAC team membership lookups
- **Files:** `packages/api/src/middleware/rbac.ts` (lines 52–56)
- Every authenticated request that requires RBAC resolves team membership via a `findUnique` DB call, potentially preceded by a `findUnique` to resolve teamId from projectId or envId. High-read workloads (e.g., CI pulling secrets frequently) will hammer the `team_members` table.
- **Severity:** LOW currently, MEDIUM at scale.

---

## Missing Infrastructure

### No CI/CD pipeline
- No `.github/` directory exists at the project root. There are no GitHub Actions workflows for linting, type checking, or running tests on pull requests.
- **Severity:** MEDIUM — PRs can merge broken code with no automated check.

### No coverage configuration or thresholds
- **Files:** `packages/api/vitest.config.ts`, `packages/cli/vitest.config.ts`
- Neither vitest config includes a `coverage` block. There are only 2 test files total: `crypto.test.ts` (unit) and `dotenv.test.ts` (unit). No tests exist for any controller, service, middleware, or router.
- **Severity:** HIGH — the entire API business logic (auth, secrets, RBAC, share links) has zero test coverage.

### No migration strategy for encrypted data if master key changes
- **Files:** `packages/api/src/lib/crypto.ts`, `packages/api/src/features/secrets/secrets.service.ts`
- There is no key rotation utility or migration script. If `MASTER_ENCRYPTION_KEY` needs to be rotated (compromised or scheduled), all secrets must be re-encrypted. No tooling exists for this.
- **Severity:** HIGH for production deployments — the most critical operational procedure for a secrets manager is undocumented and unimplemented.

### No email infrastructure for invites or notifications
- **Files:** `.env.example` (lines 26–29)
- `SMTP_*` variables are declared in `.env.example` but no SMTP client or email sending code exists anywhere in the codebase. Team invitations (`inviteMember`) add the user directly if their email already exists in the DB — there is no invite flow for new users.
- **Severity:** MEDIUM — new user onboarding requires the invited user to self-register first.

### No Dockerfile for the API
- `docker-compose.prod.yml` references `image: ${API_IMAGE:-envguard-api:latest}` but there is no `Dockerfile` in `packages/api/`. Self-hosters have no official build artifact.
- **Severity:** MEDIUM — production deployment is documented but not buildable from the repo.

### `DATABASE_POOL_MIN` and `DATABASE_POOL_MAX` from `.env.example` are unused
- **Files:** `.env.example` (lines 8–9), `packages/api/src/lib/prisma.ts`
- `prisma.ts` creates a `Pool` with only `connectionString`. The `DATABASE_POOL_MIN` / `DATABASE_POOL_MAX` env vars are documented in `.env.example` but not read by any code.
- **Severity:** LOW — documentation mismatch.

---

## Risk Assessment Summary

| Concern | Severity | Impact if Unaddressed | Effort to Fix |
|---|---|---|---|
| `PATCH /auth/me` and `POST /auth/change-password` missing | HIGH | Settings page is broken | Small — add 2 endpoints + service methods |
| `docker-compose.prod.yml` env var name mismatches | HIGH | All encryption fails in prod deployment | Trivial — rename `MASTER_KEY` → `MASTER_ENCRYPTION_KEY` |
| `pbkdf2Sync` blocks event loop on every encrypt/decrypt | HIGH | Throughput collapse under load | Small — memoize derived key |
| Interactive CLI login stores expiring JWT | HIGH | CLI unusable after 15 min | Medium — add token refresh or redirect to PAT |
| No key rotation tooling | HIGH | Cannot respond to key compromise | Large — new migration command |
| Zero test coverage for business logic | HIGH | Regressions invisible until production | Large — ongoing effort |
| Tokens in localStorage | HIGH | XSS → full secret exfiltration | Medium — migrate to httpOnly cookies |
| `SECRET_ACCESSED` audit events not emitted | MEDIUM | Compliance audit gap | Small — add `writeAuditLog` call in `listSecrets` |
| Password reset UI is a stub | MEDIUM | Users locked out permanently | Large — requires email infra |
| `bulkUpsertSecrets` N+1 queries | MEDIUM | Slow CLI push for large env files | Medium — batch with pre-fetch |
| No CI/CD pipeline | MEDIUM | Broken code merges silently | Medium — add GitHub Actions |
| No Dockerfile | MEDIUM | Self-hosting not possible | Medium — write Dockerfile |
| PBKDF2 salt derived from key | MEDIUM | Weakened key derivation | Small — use separate random salt |
| PIN brute-force on share links | MEDIUM | Weak PIN protection | Small — add per-token attempt counter |
| CORS defaults to `*` | MEDIUM | Wide open in misconfigured deploys | Trivial — remove fallback or default to `localhost` |
| `RegisterPage` sends unused `teamName` | LOW | UX confusion | Small — wire field to API or remove |
| `SIGINT` not handled | LOW | Dirty shutdown in dev | Trivial |
| `timingSafeStringEqual` is dead code | LOW | Misleading export | Trivial — remove or use |

---

## Positive Signals

**Encryption fundamentals are correct.** AES-256-GCM with random per-secret IV, authenticated encryption via GCM auth tag, and tamper detection are all properly implemented. The `crypto.ts` library is well-tested with edge cases including tampering and wrong key scenarios.

**Refresh token rotation is implemented correctly.** Presenting a already-rotated refresh token (replay attack) is detected and rejected. Tokens are stored as SHA-256 hashes, never in plaintext.

**RBAC middleware is thorough.** `requireRole` resolves team membership through multiple URL patterns (direct `teamId`, via `projectId`, via `envId`). Role hierarchy is correctly enforced via `ROLE_WEIGHT`.

**Rate limiting is in place.** Three separate limiters (auth, API, share link) with Redis backing exist. Auth endpoints are limited to 20 req / 15 min.

**PAT authentication is production-grade.** Tokens are prefixed (`eg_`), hashed before storage, and never returned after creation. `lastUsedAt` is tracked on each use.

**Error handling is consistent.** `AppError` factory pattern with structured JSON responses and proper HTTP codes is used throughout. Zod validation errors are handled centrally.

**Audit logging is fire-and-forget safe.** `writeAuditLog` catches its own errors to avoid failing the primary request if audit write fails.

**CLI config is stored with restrictive permissions.** `~/.envguard/config.json` is written with mode `0o600`; the directory is created with `0o700`.
