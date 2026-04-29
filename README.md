# EnvGuard

**Encrypted environment variable manager for development teams.**  
A self-hostable, open-source alternative to Doppler and Infisical.

```
envguard pull my-app --env=prod
✔  Pulled 24 secrets → .env
```

---

## Features

- **AES-256-GCM encryption** — every secret gets its own random IV; the master key never leaves your server
- **Per-project environments** — dev, staging, production with ordered tabs
- **Version history** — full audit trail per secret with rollback support
- **Team RBAC** — Admin / Editor / Viewer roles enforced on every route
- **Personal Access Tokens** — scoped tokens for CI/CD and the CLI
- **Share links** — generate time-limited, PIN-protected read-only links without requiring a login
- **Audit log** — immutable record of every read and write
- **CLI** — `envguard pull` / `push` / `diff` for local development and CI pipelines
- **Self-hostable** — runs entirely on your own infrastructure; no data sent to third parties

---

## Quick Start

```bash
# 1. Start the database and API
docker compose up -d

# 2. Run database migrations
docker exec -i envguard-postgres-1 psql -U postgres envguard \
  < packages/api/prisma/migrations/20240101000000_init/migration.sql

# 3. Start the web UI
pnpm --filter @envguard/web dev
```

Open [http://localhost:5173](http://localhost:5173), create an account, and start adding secrets.

---

## Architecture

```
┌─────────────────────┐     HTTPS      ┌──────────────────────┐
│   Web  (React SPA)  │ ◄────────────► │   API  (Express)     │
│   Vite · shadcn/ui  │                │   JWT · Zod · Prisma │
└─────────────────────┘                └──────────┬───────────┘
                                                  │
┌─────────────────────┐                ┌──────────▼───────────┐
│   CLI  (Node.js)    │ ◄── PAT ──────►│   PostgreSQL 16      │
│   Commander · chalk │                │   (encrypted values) │
└─────────────────────┘                └──────────────────────┘
                                                  │
                                       ┌──────────▼───────────┐
                                       │   Redis 7            │
                                       │   (rate limiting)    │
                                       └──────────────────────┘
```

**Encryption flow:**
1. Client sends plaintext value over TLS
2. API generates a random 96-bit IV per secret
3. `crypto.createCipheriv("aes-256-gcm", masterKey, iv)` encrypts the value
4. Auth tag is prepended to the ciphertext before storage
5. Decryption reverses the process — the master key is read from env at runtime

---

## Project Structure

```
envguard/
├── packages/
│   ├── api/          # Express REST API
│   │   ├── prisma/   # Database schema + migrations
│   │   └── src/
│   │       ├── features/    # auth · teams · projects · environments · secrets
│   │       ├── middleware/  # JWT auth · RBAC · rate limiting · audit logger
│   │       └── lib/         # crypto · prisma · redis · logger
│   ├── web/          # React SPA
│   │   └── src/
│   │       ├── pages/       # 11 pages (auth, dashboard, project, audit, …)
│   │       ├── components/  # shadcn/ui primitives + SecretRow · DiffViewer
│   │       └── hooks/       # React Query hooks for every API domain
│   └── cli/          # envguard CLI
│       └── src/
│           ├── commands/    # login · logout · whoami · projects · pull · push · diff
│           └── lib/         # api · config · dotenv · prompt · output
├── docker-compose.yml
├── docker-compose.prod.yml
└── deploy/nginx.conf
```

---

## CLI

Install globally:

```bash
npm install -g envguard
# or
pnpm add -g envguard
```

### Commands

```bash
# Authenticate
envguard login                          # interactive email + password
envguard login --token <pat>            # Personal Access Token

# Navigate
envguard whoami                         # show current user + team
envguard projects                       # list team projects

# Secrets
envguard pull my-app --env=dev          # pull → .env
envguard pull my-app --env=dev --output=.env.local
envguard push my-app --env=staging      # .env → server (confirms before prod)
envguard push my-app --env=prod --yes   # skip confirmation

# Diff
envguard diff my-app --from=dev --to=prod

# Auth
envguard logout
```

### .envguard.json (project defaults)

Place in the project root to avoid repeating `--env` every time:

```json
{
  "project": "my-app",
  "environment": "dev"
}
```

Then simply run `envguard pull` and `envguard push`.

---

## API

Full REST reference: [`docs/API.md`](docs/API.md)

Base URL: `http://localhost:3000/api`  
Interactive docs: `http://localhost:3000/api/docs` (Swagger UI)

Key endpoints:

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/auth/register` | Create account + team |
| `POST` | `/auth/login` | Get access + refresh tokens |
| `GET`  | `/teams/:id/projects` | List projects |
| `GET`  | `/environments/:id/secrets` | Fetch decrypted secrets |
| `PUT`  | `/environments/:id/secrets/:key` | Upsert a secret |
| `POST` | `/environments/:id/secrets/bulk` | Bulk import |
| `GET`  | `/teams/:id/audit` | Audit log with filters |

---

## Deployment

### Docker (recommended)

```bash
# Copy and fill in secrets
cp .env.example .env.prod

# Build the API image
docker build -t envguard-api:latest -f packages/api/Dockerfile .

# Start production stack
API_IMAGE=envguard-api:latest docker compose -f docker-compose.prod.yml up -d
```

Required env vars for production (see `.env.example`):

```
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
JWT_SECRET=<64-char random string>
JWT_REFRESH_SECRET=<64-char random string>
MASTER_KEY=<32-byte hex key for AES-256>
```

Generate secrets:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Frontend on Vercel

```bash
cd packages/web
vercel deploy
```

`vercel.json` is already configured with SPA rewrites and asset caching.

### Frontend on VPS (nginx)

```bash
pnpm --filter @envguard/web build
rsync -a packages/web/dist/ user@your-server:/var/www/envguard/
# Copy deploy/nginx.conf to /etc/nginx/sites-available/envguard
# Update server_name and SSL certificate paths, then reload nginx
```

---

## Development

### Prerequisites

- Node.js 20+
- pnpm 10+
- Docker Desktop (for PostgreSQL + Redis)

### Setup

```bash
git clone https://github.com/your-org/envguard
cd envguard
pnpm install

# Start database + Redis
docker compose up -d postgres redis

# Apply migrations
docker exec -i envguard-postgres-1 psql -U postgres envguard \
  < packages/api/prisma/migrations/20240101000000_init/migration.sql

# Copy env file
cp packages/api/.env.example packages/api/.env

# Start API and web concurrently
pnpm --filter @envguard/api dev &
pnpm --filter @envguard/web dev
```

### Running tests

```bash
pnpm --filter @envguard/api test
pnpm --filter @envguard/cli test
```

---

## Contributing

1. Fork the repo and create a feature branch: `git checkout -b feat/my-feature`
2. Follow the existing code style — ESLint + Prettier configs are included
3. Add or update tests for any changed behaviour
4. Commit with [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, etc.
5. Open a pull request describing what changed and why

Bug reports and feature requests welcome via [GitHub Issues](https://github.com/your-org/envguard/issues).

---

## Stack

| Layer | Technology |
|-------|-----------|
| API | Node.js 20, Express 4, TypeScript 5.7 |
| ORM | Prisma 6 + pg driver adapter |
| Auth | JWT (15 min) + refresh token rotation |
| Encryption | AES-256-GCM (Node.js crypto) |
| Database | PostgreSQL 16 |
| Cache / rate-limit | Redis 7 |
| Web | React 19, Vite 6, Tailwind CSS v4, shadcn/ui |
| CLI | Commander.js, chalk, ora |
| Package manager | pnpm 10 workspaces |

---

## License

MIT — see [LICENSE](LICENSE).
