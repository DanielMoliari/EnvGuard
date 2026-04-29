# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Planned
- GitHub Actions CI/CD pipeline
- Secret import from AWS Secrets Manager / HashiCorp Vault
- Webhook notifications on secret changes
- Secret expiry and rotation reminders
- Organization-level multi-team support

---

## [0.1.0] — 2026-04-29

### Added

#### API (`packages/api`)
- Express 4 REST API with TypeScript strict mode throughout
- AES-256-GCM encryption for all secret values — unique 96-bit IV per secret, auth tag integrity check
- JWT authentication: 15-minute access tokens + refresh token rotation with stolen-token detection
- Personal Access Tokens (PAT) for CLI/CI auth — raw token shown once, only bcrypt hash stored
- Full RBAC: Admin / Editor / Viewer roles with weight-based enforcement middleware
- Prisma 6 ORM with pg driver adapter (bypasses Rust engine, arm64-compatible)
- 8 feature domains: auth, teams, projects, environments, secrets, audit, tokens, share links
- Share links with optional bcrypt-hashed PIN, expiry, and max-access limits
- Paginated audit log with action/user/date filters
- Redis-backed rate limiting via rate-limit-redis (auth: 20/15 min, API: 300/min)
- Pino structured logging — secret values never appear in log output
- Zod validation on all request bodies, params, and query strings
- Swagger UI at `/api/docs`
- Global error handler with typed AppError class

#### Web (`packages/web`)
- React 19 SPA with Vite 6 and Tailwind CSS v4
- Dark mode default with light mode toggle (persisted in localStorage)
- Electric blue `#3b82f6` accent; JetBrains Mono for secret values
- 11 pages: Login, Register, Forgot Password, Dashboard, Project view, Share, Audit, Tokens, Team, User Settings, Public Share
- `SecretRow`: inline editor, mask/reveal toggle, copy-to-clipboard, version badge
- `DiffViewer`: side-by-side +/~/- diff between any two environments
- `AuditTimeline`: vertical timeline with avatars and action badges
- Bulk `.env` import/paste, per-environment `.env` export
- Version history modal per secret
- Zustand stores for auth state and UI preferences
- React Query for all server state (30 s stale time, transparent token refresh)
- Full loading skeletons and empty states throughout

#### CLI (`packages/cli`)
- `envguard login` — interactive email/password or `--token <pat>`
- `envguard logout` — server revoke + local credential clear
- `envguard whoami` — show authenticated user, team, server URL
- `envguard projects` — tabular project list
- `envguard pull` — fetch secrets, write `.env`, masked preview
- `envguard push` — upload `.env` to server with production guard (y/N prompt, red banner)
- `envguard diff --from=dev --to=prod` — colored terminal diff with +/~/- prefixes
- Config stored at `~/.envguard/config.json` (mode 0600)
- Project defaults from `.envguard.json` in working directory
- Bundled to single ESM file (25 KB) via tsup with `#!/usr/bin/env node` shebang
- Graceful error handling for network failures and all HTTP error codes

#### Infrastructure
- `docker-compose.yml` — PostgreSQL 16 + Redis 7 + API for local development
- `docker-compose.prod.yml` — production-ready stack with env-var secrets
- `packages/api/Dockerfile` — multi-stage build, non-root user, health check
- `deploy/nginx.conf` — TLS termination, SPA rewrites, API proxy, security headers
- `packages/web/vercel.json` — Vercel deployment config with SPA rewrites and asset caching

---

[Unreleased]: https://github.com/your-org/envguard/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/your-org/envguard/releases/tag/v0.1.0
