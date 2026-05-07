# Integrations & External Dependencies

**Analysis Date:** 2026-05-07

## Infrastructure

### Docker Services

**Development** (`docker-compose.yml`):
- **PostgreSQL 16** (`postgres:16-alpine`)
  - Default port: `16710` (host) → `5432` (container), configurable via `POSTGRES_PORT`
  - DB name: `envguard`, user: `postgres`
  - Health check: `pg_isready -U postgres` every 5s
  - Persistent volume: `postgres_data`
- **Redis 7** (`redis:7-alpine`)
  - Default port: `28082` (host) → `6379` (container), configurable via `REDIS_PORT`
  - No auth in dev
  - Health check: `redis-cli ping` every 5s
  - Persistent volume: `redis_data`
- **API** (built from `packages/api/Dockerfile`)
  - Default port: `64840`, depends on postgres+redis health checks

**Production** (`docker-compose.prod.yml`):
- Same PostgreSQL 16 and Redis 7 images
- Redis requires `REDIS_PASSWORD` (passed via `redis-server --requirepass`)
- API uses pre-built image (`${API_IMAGE:-envguard-api:latest}`)
- API port bound to `127.0.0.1` only (not exposed externally)
- Requires `POSTGRES_PASSWORD`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `MASTER_KEY` env vars

### Environment Variable Management

All configuration is via environment variables, loaded from root `.env` file.

**Required env vars** (from `.env.example`):

| Variable | Purpose | Example |
|---|---|---|
| `NODE_ENV` | Runtime mode | `development` |
| `PORT` | API server port | `64840` |
| `API_BASE_URL` | Public API URL | `http://localhost:64840` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:password@localhost:16710/envguard` |
| `POSTGRES_PORT` | Host-side DB port | `16710` |
| `DATABASE_POOL_MIN` | PG pool min connections | `2` |
| `DATABASE_POOL_MAX` | PG pool max connections | `10` |
| `JWT_SECRET` | JWT signing secret | (min 32 chars) |
| `JWT_ACCESS_EXPIRES_IN` | Access token TTL | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token TTL | `7d` |
| `MASTER_ENCRYPTION_KEY` | AES-256 master key | 64 hex chars (32 bytes) |
| `REDIS_PORT` | Host-side Redis port | `28082` |
| `REDIS_URL` | Redis connection URL | `redis://localhost:28082` |
| `VITE_PORT` | Web dev server port | `65201` |
| `VITE_API_URL` | API URL for web client | `http://localhost:64840/api` |
| `VITE_APP_NAME` | App name in web UI | `EnvGuard` |
| `SMTP_HOST` | Email server host | (optional) |
| `SMTP_PORT` | Email server port | (optional) |
| `SMTP_USER` | Email sender address | (optional) |
| `SMTP_PASS` | Email sender password | (optional) |
| `CORS_ORIGIN` | Allowed CORS origin | (defaults to `*`) |

**Loading**: The API dev script sets `DOTENV_CONFIG_PATH=../../.env` and uses `dotenv` package (`import "dotenv/config"` in `packages/api/src/index.ts`). Root `.env` is the single source of truth for all packages.

## Third-party Services

### No external SaaS integrations are used for core functionality.

- **No Stripe** — no payments
- **No AWS/GCP/Azure** — no cloud SDK dependencies
- **No SendGrid/Postmark/Resend** — email is optionally SMTP-configured but no SDK is imported
- **No Sentry/Datadog** — no error tracking or APM service
- **No Auth0/Clerk/Supabase Auth** — auth is fully custom (JWT + PAT, see STACK.md)
- **No S3/object storage** — file storage not used

### SMTP (Optional, Not Yet Implemented)

Email configuration (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) is present in `.env.example` for future invite/notification use. No email library is installed and no email-sending code exists yet.

### OpenAPI / Swagger

- **swagger-jsdoc** ^6.2.8 — generates OpenAPI 3.0 spec from JSDoc annotations in `packages/api/src/features/**/*.router.ts`
- **swagger-ui-express** ^5.0.1 — serves interactive docs at `/api-docs`
- JSON spec available at `/api-docs.json`
- This is developer tooling, not a third-party integration

## Internal Package Communication

### Web → API

- **Protocol**: HTTP REST via `/api` prefix
- **Dev proxy**: Vite dev server (`packages/web/vite.config.ts`) proxies `/api` requests to `http://localhost:${PORT:-64840}` — no CORS issues in development
- **HTTP client**: `axios` ^1.15.2 (`packages/web/src/lib/api.ts`)
  - Base URL: `/api` (relative, works through Vite proxy in dev, direct in prod)
  - Auth: `Authorization: Bearer <access_token>` header injected by request interceptor
  - Refresh: response interceptor auto-retries on 401, calls `POST /api/auth/refresh`, queues concurrent requests
  - Token storage: `localStorage` (`access_token`, `refresh_token`)

### CLI → API

- **Protocol**: HTTP REST via configurable `apiUrl` from CLI config file
- **HTTP client**: Node.js native `fetch` (`packages/cli/src/lib/api.ts`)
- **Auth**: `Authorization: Bearer <PAT>` header (Personal Access Token)
- **Config storage**: local config file managed by `packages/cli/src/lib/config.ts`
- **No shared type package**: CLI and web each define their own request/response types. A `packages/shared` package is planned but does not exist yet.

### Rate Limiting (Redis-backed)

Redis is used exclusively for rate limit state via `rate-limit-redis` ^4.3.1. Three limiters are configured in `packages/api/src/middleware/rateLimiter.ts`:

| Limiter | Window | Max Requests | Redis key prefix |
|---|---|---|---|
| `authRateLimiter` | 15 min | 20 | `rl:auth:` |
| `apiRateLimiter` | 1 min | 300 | `rl:api:` |
| `shareLinkRateLimiter` | 15 min | 30 | `rl:share:` |

Redis is NOT used for session storage, caching, or queues — only rate limiting.

## CI/CD

- **No CI/CD pipeline exists.** There is no `.github/` directory and no GitHub Actions workflows.
- **No deployment automation** — production deployment is manual via `docker-compose.prod.yml`.

## Notable Absences

- **No external encryption library** — AES-256-GCM implemented using Node.js built-in `crypto` module only (`packages/api/src/lib/crypto.ts`)
- **No session store** — stateless JWT auth; refresh tokens stored in PostgreSQL, not Redis
- **No message queue** — no BullMQ, RabbitMQ, or similar
- **No CDN or static asset service** — web assets served directly by Vite (dev) or the built output
- **No shared types package** — `packages/shared` is planned but absent; types are duplicated across web and CLI
- **No GitHub Actions** — CI/CD not yet set up
- **No email SDK** — SMTP config present in `.env.example` but not wired up
- **No feature flags service** — no LaunchDarkly, Statsig, etc.
- **No observability platform** — logging is pino to stdout only; no Datadog, Sentry, or similar

---

*Integration audit: 2026-05-07*
