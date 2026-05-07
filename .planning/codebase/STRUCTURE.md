# File & Directory Structure

**Analysis Date:** 2026-05-07

## Root Level

```
EnvGuard/
├── package.json           # Monorepo root — scripts, pnpm config, shared devDependencies
├── pnpm-workspace.yaml    # Declares packages/* as workspaces
├── pnpm-lock.yaml         # Lockfile
├── tsconfig.json          # Base TypeScript config (strict mode) — extended by each package
├── eslint.config.js       # ESLint 9 flat config — root rules applied across packages
├── .prettierrc            # Prettier config
├── .prettierignore
├── .gitignore
├── .env                   # Local env vars (not committed)
├── .env.example           # Template for required env vars
├── docker-compose.yml     # Dev infra: postgres:16-alpine + redis:7-alpine
├── docker-compose.prod.yml
├── CHANGELOG.md
├── README.md
├── LICENSE
├── CLAUDE.md              # Project context for AI tooling
├── deploy/
│   └── nginx.conf         # Nginx reverse proxy config for production
├── docs/
│   ├── ARCHITECTURE.md    # High-level architecture narrative
│   ├── API.md             # Full REST API reference
│   └── presentation.html  # (non-source)
└── packages/
    ├── api/               # Express REST API
    ├── web/               # React SPA
    └── cli/               # Node.js CLI binary
```

## packages/api/

```
packages/api/
├── package.json           # @envguard/api — deps: express, prisma, bcrypt, zod, pino, ioredis, etc.
├── tsconfig.json          # Extends root, targets ESNext + Node, outputs to dist/
├── vitest.config.ts       # Vitest test runner config
├── Dockerfile             # Production container
├── prisma/
│   ├── schema.prisma      # Prisma schema — 12 models, 2 enums
│   └── migrations/
│       └── 20240101000000_init/
│           └── migration.sql
└── src/
    ├── index.ts           # Entry: connects DB + Redis, starts HTTP server on PORT (default 64840)
    ├── app.ts             # Express app factory: middleware stack, route mounting, Swagger setup
    ├── errors/
    │   └── AppError.ts    # Typed error class with static factories (unauthorized, notFound, etc.)
    ├── generated/
    │   └── prisma/        # Auto-generated Prisma client (do not edit manually)
    ├── lib/
    │   ├── crypto.ts      # AES-256-GCM encrypt/decrypt, PBKDF2 key derivation, token/pin generation
    │   ├── logger.ts      # Pino logger instance
    │   ├── prisma.ts      # PrismaClient singleton (uses @prisma/adapter-pg driver adapter)
    │   └── redis.ts       # ioredis client singleton
    ├── middleware/
    │   ├── authenticate.ts  # JWT verify, PAT lookup, authenticateAny; also: signAccessToken, createRefreshToken, rotateRefreshToken
    │   ├── auditLogger.ts   # auditMiddleware (IP extraction), writeAuditLog()
    │   ├── errorHandler.ts  # Express error handler — formats AppError → JSON
    │   ├── rateLimiter.ts   # Three rate limiters (auth, api, shareLink) backed by Redis
    │   └── rbac.ts          # requireRole(minRole) — resolves teamId from URL params, checks TeamMember
    ├── routes/
    │   └── index.ts         # Root API router — mounts all feature routers, resolveTeamFromProject helper
    ├── types/
    │   └── express.d.ts     # Augments Express.Request with user and teamMembership
    ├── features/
    │   ├── auth/
    │   │   ├── auth.router.ts       # POST register/login/refresh/logout, GET me
    │   │   ├── auth.controller.ts   # Request parsing, calls service
    │   │   ├── auth.service.ts      # registerUser, loginUser, refreshTokens, logoutUser, getMe
    │   │   └── auth.validation.ts   # Zod schemas for auth inputs
    │   ├── teams/
    │   │   ├── teams.router.ts      # CRUD + member management
    │   │   ├── teams.controller.ts
    │   │   ├── teams.service.ts
    │   │   └── teams.validation.ts
    │   ├── projects/
    │   │   ├── projects.router.ts   # Nested under /teams/:teamId/projects
    │   │   ├── projects.controller.ts
    │   │   ├── projects.service.ts  # createProject auto-creates development/staging/production envs
    │   │   └── projects.validation.ts
    │   ├── environments/
    │   │   ├── environments.router.ts   # Nested under /projects/:projectId/environments
    │   │   ├── environments.controller.ts
    │   │   ├── environments.service.ts
    │   │   └── environments.validation.ts
    │   ├── secrets/
    │   │   ├── secrets.router.ts    # Nested under /environments/:envId/secrets; uses authenticateAny
    │   │   ├── secrets.controller.ts
    │   │   ├── secrets.service.ts   # encrypt/decrypt on every read/write; bulkUpsert; version history
    │   │   └── secrets.validation.ts
    │   ├── audit/
    │   │   ├── audit.router.ts      # GET /teams/:teamId/audit-log (paginated, filtered)
    │   │   ├── audit.controller.ts
    │   │   ├── audit.service.ts
    │   │   └── audit.validation.ts
    │   ├── tokens/
    │   │   ├── tokens.router.ts     # CRUD for PersonalAccessTokens
    │   │   ├── tokens.controller.ts
    │   │   ├── tokens.service.ts
    │   │   └── tokens.validation.ts
    │   └── share/
    │       ├── share.router.ts      # Two routers: shareLinksRouter (auth) + sharePublicRouter (no auth)
    │       ├── share.controller.ts
    │       ├── share.service.ts     # PIN bcrypt comparison, access count enforcement
    │       └── share.validation.ts
    └── __tests__/
        └── crypto.test.ts           # Unit tests for crypto functions
```

## packages/web/

```
packages/web/
├── package.json           # @envguard/web — react, react-router-dom, @tanstack/react-query, zustand, axios, shadcn/ui deps
├── tsconfig.json          # Extends root, JSX react-jsx, path alias @ → src/
├── vite.config.ts         # Vite 6 + React + Tailwind; /api proxy → localhost:64840; port 65201
├── vercel.json            # Vercel deployment config (SPA rewrites)
├── index.html             # HTML entry point
└── src/
    ├── main.tsx           # ReactDOM.createRoot, mounts App
    ├── App.tsx            # QueryClientProvider + BrowserRouter + all route definitions
    ├── index.css          # Global styles, Tailwind directives, CSS variables (indigo accent, dark bg)
    ├── types/
    │   └── index.ts       # TypeScript interfaces mirroring API shapes (User, Team, Project, Secret, etc.)
    ├── lib/
    │   ├── api.ts         # axios instance (baseURL /api); request interceptor adds Bearer token; response interceptor handles 401 + token refresh with queue
    │   └── utils.ts       # shadcn/ui utility (cn() class merger)
    ├── stores/
    │   ├── auth.store.ts  # Zustand store with persist: user, team, accessToken — clearAuth/setAuth
    │   └── ui.store.ts    # UI-level state (sidebar, modals, etc.)
    ├── hooks/
    │   ├── use-projects.ts   # TanStack Query hooks for projects CRUD
    │   ├── use-secrets.ts    # TanStack Query hooks for secrets CRUD + versions
    │   ├── use-audit.ts      # TanStack Query hook for audit log
    │   ├── use-share.ts      # TanStack Query hooks for share links
    │   ├── use-team.ts       # TanStack Query hooks for team + members
    │   ├── use-tokens.ts     # TanStack Query hooks for PATs
    │   └── use-toast.ts      # Toast notification hook (shadcn/ui pattern)
    ├── components/
    │   ├── layout/
    │   │   ├── AppShell.tsx    # Auth guard (redirects to /login if no user) + Sidebar + Outlet
    │   │   ├── Sidebar.tsx     # Navigation sidebar
    │   │   └── PageHeader.tsx  # Page title/actions bar
    │   ├── shared/
    │   │   ├── SecretRow.tsx      # Individual secret display row (masking, copy, edit)
    │   │   ├── DiffViewer.tsx     # Side-by-side env diff display
    │   │   └── AuditTimeline.tsx  # Audit log timeline component
    │   └── ui/                 # shadcn/ui components (Radix primitives)
    │       ├── button.tsx
    │       ├── input.tsx
    │       ├── dialog.tsx
    │       ├── alert-dialog.tsx
    │       ├── card.tsx
    │       ├── badge.tsx
    │       ├── avatar.tsx
    │       ├── dropdown-menu.tsx
    │       ├── select.tsx
    │       ├── tabs.tsx
    │       ├── switch.tsx
    │       ├── separator.tsx
    │       ├── scroll-area.tsx
    │       ├── skeleton.tsx
    │       ├── textarea.tsx
    │       ├── toast.tsx
    │       └── toaster.tsx
    └── pages/
        ├── auth/
        │   ├── LoginPage.tsx
        │   ├── RegisterPage.tsx
        │   └── ForgotPasswordPage.tsx
        ├── DashboardPage.tsx      # Project list (also handles /projects route)
        ├── ProjectPage.tsx        # Project detail: environments + secrets management
        ├── SharePage.tsx          # Share link management for a project
        ├── PublicSharePage.tsx    # Unauthenticated share link access (/share/:token)
        ├── AuditPage.tsx          # Team audit log
        ├── TokensPage.tsx         # PAT management
        ├── TeamPage.tsx           # Team members management
        └── UserSettingsPage.tsx   # User profile settings
```

## packages/cli/

```
packages/cli/
├── package.json       # @envguard/cli — commander, ora, chalk, dotenv
├── tsconfig.json      # Extends root, ESNext, Node
├── tsup.config.ts     # tsup bundler: ESM output, #!/usr/bin/env node banner, entry src/index.ts
├── vitest.config.ts
├── dist/              # Built CLI binary (committed? gitignored)
└── src/
    ├── index.ts           # Commander program: registers 7 subcommands
    ├── commands/
    │   ├── login.ts       # Prompts for email/password or --token PAT; writes to ~/.envguard/config.json
    │   ├── logout.ts      # Clears auth from config, calls POST /auth/logout
    │   ├── whoami.ts      # GET /auth/me, displays user info
    │   ├── projects.ts    # Lists projects for current team
    │   ├── pull.ts        # Resolves project+env IDs, fetches secrets, writes .env file
    │   ├── push.ts        # Reads local .env, calls POST /environments/:envId/secrets/bulk
    │   └── diff.ts        # Fetches two environments, displays key-level diff
    ├── lib/
    │   ├── api.ts         # fetch-based HTTP client; reads token from config; ApiError class
    │   ├── config.ts      # Read/write ~/.envguard/config.json (mode 0600); stores apiUrl, token, teamId, currentProject
    │   ├── dotenv.ts      # Parse and write .env files
    │   ├── output.ts      # Chalk-based print helpers: printError, printSuccess, printWarn, maskValue
    │   ├── project.ts     # resolveProject/resolveEnvironment from args or .envguard.json; writeLocalConfig
    │   └── prompt.ts      # readline-based prompts (confirm, text input, password)
    └── __tests__/
        └── dotenv.test.ts  # Unit tests for .env parsing/writing
```

## Notable Patterns

**Feature slice in API**: Every feature directory contains exactly four files: `*.router.ts`, `*.controller.ts`, `*.service.ts`, `*.validation.ts`. Adding a new feature means creating a new directory under `packages/api/src/features/` following this pattern.

**File naming**: `kebab-case` for all files. Feature files named `<feature>.<layer>.ts` (e.g., `secrets.service.ts`). React components in PascalCase (`ProjectPage.tsx`, `AppShell.tsx`). Hooks prefixed `use-` in kebab-case files.

**Path alias**: Web package uses `@/` → `packages/web/src/` (configured in `vite.config.ts` and `tsconfig.json`). API and CLI use relative imports with `.js` extension (required for ESM Node).

**Where to add new code:**

- New API feature: create `packages/api/src/features/<name>/` with all four files; mount router in `packages/api/src/routes/index.ts`
- New web page: add page component to `packages/web/src/pages/`, add route in `packages/web/src/App.tsx`, add data hooks to `packages/web/src/hooks/`
- New web UI component: add to `packages/web/src/components/shared/` (business components) or `packages/web/src/components/ui/` (primitive/shadcn components)
- New CLI command: add file to `packages/cli/src/commands/`, register with `program.addCommand()` in `packages/cli/src/index.ts`
- New shared library util for API: add to `packages/api/src/lib/`
- New middleware: add to `packages/api/src/middleware/`

**Prisma client location**: Generated at `packages/api/src/generated/prisma/` — import as `import { PrismaClient } from "../generated/prisma/index.js"`. Do not import from `@prisma/client` directly.

**ESM throughout**: All three packages use `"type": "module"`. Import paths in TypeScript source files use `.js` extension (Node ESM resolution). The API is compiled with `tsc`; the CLI is bundled with `tsup`.

**Local project config**: CLI writes per-directory config to `.envguard.json` (project slug + environment name) for `pull`/`push` to work without arguments. User-level config lives at `~/.envguard/config.json`.
