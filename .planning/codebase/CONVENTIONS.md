# Code Conventions

**Analysis Date:** 2026-05-07

## TypeScript Style

**Strict mode settings** (root `tsconfig.json`):
- `strict: true`
- `strictNullChecks: true`
- `noUncheckedIndexedAccess: true`
- `noImplicitOverride: true`
- `noUnusedLocals: true`
- `noUnusedParameters: true` (unused params must be prefixed `_`, e.g. `_req`, `_ip`)
- `forceConsistentCasingInFileNames: true`
- `isolatedModules: true`

**Module system:**
- API and CLI: `"module": "NodeNext"`, `"moduleResolution": "NodeNext"` — all local imports use `.js` extension at the import site (e.g. `import { prisma } from "../../lib/prisma.js"`)
- Web: `"module": "ESNext"`, `"moduleResolution": "Bundler"` — no extension needed in imports

**Import style:**
- Named imports preferred over default imports for library functions
- Default imports used for Express `Router`, React components, and page-level exports
- `import type` required for type-only imports (enforced by ESLint rule `@typescript-eslint/consistent-type-imports`)
- Path alias `@/*` maps to `./src/*` in all three packages

**Import ordering** (enforced by `eslint-plugin-import`):
1. `builtin` (node built-ins: `fs`, `path`, `crypto`)
2. `external` (npm packages)
3. `internal` (monorepo-local)
4. `parent` (`../`)
5. `sibling` (`./`)
6. `index`
7. `type`

Each group separated by a blank line. Groups sorted alphabetically (case-insensitive).

Example from `packages/api/src/features/auth/auth.service.ts`:
```typescript
import bcrypt from "bcrypt";

import { AppError } from "../../errors/AppError.js";
import { signAccessToken, createRefreshToken } from "../../middleware/authenticate.js";
import { prisma } from "../../lib/prisma.js";
import type { RegisterInput, LoginInput } from "./auth.validation.js";
```

## Naming Conventions

**Files:**
- `kebab-case` for multi-word feature files: `audit.controller.ts`, `rate-limiter is rateLimiter.ts` (camelCase actually used: `auditLogger.ts`, `errorHandler.ts`, `rateLimiter.ts`)
- Feature files follow `<feature>.<role>.ts` pattern: `auth.controller.ts`, `auth.service.ts`, `auth.router.ts`, `auth.validation.ts`
- React components: `PascalCase.tsx` — `SecretRow.tsx`, `AppShell.tsx`, `LoginPage.tsx`
- React hooks: `use-<name>.ts` (kebab-case) — `use-secrets.ts`, `use-projects.ts`, `use-toast.ts`
- Zustand stores: `<name>.store.ts` — `auth.store.ts`, `ui.store.ts`
- shadcn/ui components: `kebab-case.tsx` — `alert-dialog.tsx`, `dropdown-menu.tsx`

**Functions:**
- `camelCase` throughout — `registerUser`, `loginUser`, `listSecrets`, `createRefreshToken`
- Factory functions that return middleware use `require*` prefix — `requireRole()`, `requireAdmin()`, `requireEditor()`, `requireTeamMember()`
- Async handlers consistently typed with explicit `Promise<void>` return

**Variables:**
- `camelCase` — `accessToken`, `refreshToken`, `passwordHash`, `encryptedValue`
- Constants: `SCREAMING_SNAKE_CASE` for module-level — `BCRYPT_ROUNDS`, `ROLE_WEIGHT`, `ALGORITHM`, `IV_BYTES`
- Environment variable access: always via `process.env["VAR_NAME"]` (bracket notation, never dot notation)

**Types and interfaces:**
- Types: `PascalCase` — `ErrorCode`, `AccessTokenPayload`, `StoredConfig`, `EncryptResult`
- Interfaces: `PascalCase` — `AuthState`, `UIState`, `SecretRowProps`
- Zod-inferred types: `type FooInput = z.infer<typeof fooSchema>["body"]` pattern
- Union string types preferred over enums: `type TeamRole = "ADMIN" | "EDITOR" | "VIEWER"`

**React components:**
- `PascalCase` named exports for shared components: `export function SecretRow(...)` in `components/`
- Default exports for pages: `export default function LoginPage()`
- Props interfaces named `<ComponentName>Props`: `interface SecretRowProps { ... }`

## Module Structure

**API package** (`packages/api/src/`):
- Feature-sliced: each domain lives in `features/<name>/` with exactly 4 files: `.controller.ts`, `.service.ts`, `.router.ts`, `.validation.ts`
- Shared infrastructure in `lib/` — `crypto.ts`, `logger.ts`, `prisma.ts`, `redis.ts`
- Cross-cutting middleware in `middleware/` — `authenticate.ts`, `errorHandler.ts`, `rateLimiter.ts`, `rbac.ts`, `auditLogger.ts`
- Single route aggregator at `routes/index.ts`
- App setup at `app.ts`, server entry at `index.ts`
- Type augmentation in `types/express.d.ts` (adds `req.user`, `req.teamMembership`, `req.auditIp`)

**Web package** (`packages/web/src/`):
- `components/ui/` — shadcn/ui primitives (generated, not hand-written)
- `components/layout/` — app shell, sidebar, page header
- `components/shared/` — reusable domain components
- `pages/` — one file per route, sub-directory `pages/auth/` for auth pages
- `hooks/` — one file per domain, named `use-<domain>.ts`
- `stores/` — Zustand stores, one per concern
- `lib/` — `api.ts` (axios instance + interceptors), `utils.ts` (cn, formatters)
- `types/index.ts` — all shared TypeScript interfaces for the web package

**CLI package** (`packages/cli/src/`):
- `commands/` — one file per CLI subcommand
- `lib/` — `api.ts`, `config.ts`, `dotenv.ts`, `output.ts`, `project.ts`, `prompt.ts`

**Export patterns:**
- Named exports throughout — no barrel `index.ts` re-export files in feature directories
- Services exported as namespace: `import * as authService from "./auth.service.js"`
- Controllers exported as named functions, imported as namespace in routers: `import * as authController from "./auth.controller.js"`

## API Conventions

**Route naming:**
- REST resource naming with plural nouns: `/teams`, `/projects`, `/environments`, `/secrets`
- Nested resources express ownership: `/teams/:teamId/projects`, `/environments/:envId/secrets`
- Auth routes under `/auth/`: `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`
- All routes prefixed at `/api` level in `app.ts`

**Response shape:**
- Success list responses: `{ <resource>s: [...] }` — e.g. `res.json({ projects })`, `res.json({ secrets })`
- Success single-item: returns object directly or wrapped depending on context
- Created responses: `res.status(201).json(result)`
- Deleted responses: `res.status(204).send()` (no body)
- Error responses: always `{ error: { code: string, message: string, details?: object } }` shape

**Error handling:**
- All errors funnel through Express `next(err)` — never `res.status().json()` inline in controllers
- `AppError` class with static factory methods: `AppError.notFound("Resource")`, `AppError.conflict(msg)`, `AppError.unauthorized()`, `AppError.forbidden()`, `AppError.internal()`
- `ZodError` caught and formatted in global `errorHandler` middleware at `src/middleware/errorHandler.ts`
- Prisma `P2002` (unique constraint) caught in `errorHandler` and mapped to 409
- Controllers follow identical try/catch pattern: parse with Zod → call service → `res.json()` → `catch (err) { next(err) }`

**Validation approach (Zod):**
- Each feature has a `*.validation.ts` file with Zod schemas
- Schemas wrap both `body` and `params` in a single schema object: `z.object({ body: z.object({...}), params: z.object({...}) })`
- Parsed at top of controller: `const { body, params } = fooSchema.parse({ body: req.body, params: req.params })`
- Types exported from validation file: `export type RegisterInput = z.infer<typeof registerSchema>["body"]`
- Params use `z.string().cuid()` for ID fields

**OpenAPI documentation:**
- JSDoc `@openapi` annotations inline in router files (processed by `swagger-jsdoc`)
- Swagger UI served at `/api-docs`, JSON spec at `/api-docs.json`
- All routes annotated with summary, tags, requestBody, responses

## React Conventions (web package)

**Component patterns:**
- Function components only — no class components
- Props destructured in the function signature: `export function SecretRow({ secret, onSave, canEdit }: SecretRowProps)`
- Local state via `useState`, refs via `useRef`
- Internal handlers defined as named `async function` inside the component: `async function handleSave() {...}`
- Toggle state pattern: `setState((v) => !v)` or `setState((s) => !s.sidebarCollapsed)`

**State management:**
- Server state: TanStack Query (React Query v5) via custom hooks in `hooks/`
- Each hook file exports multiple related hooks: `useSecrets`, `useCreateSecret`, `useUpdateSecret`, `useDeleteSecret`
- Query keys: array form `["secrets", environmentId]`, `["projects"]`, `["secret-versions", envId, secretId]`
- Mutations invalidate the relevant query key on success via `qc.invalidateQueries({ queryKey: [...] })`
- Client/UI state: Zustand stores in `stores/` with `persist` middleware for persistence
- Form state: `react-hook-form` with `zodResolver` — schema defined inline in the page file

**Routing:**
- React Router v7 (`react-router-dom`)
- All authenticated routes wrapped in `<AppShell />` layout component as a parent `<Route>`
- Navigation via `useNavigate()` hook after mutations
- Route params accessed via `useParams()` — not shown directly but inferred from pattern

**Styling:**
- Tailwind CSS v4 utility classes
- `cn()` helper from `@/lib/utils` for conditional class merging (`clsx` + `tailwind-merge`)
- shadcn/ui components from `@/components/ui/` — Radix primitives with Tailwind styling
- Lucide React for icons, sized at `h-3.5 w-3.5` (small) or `h-4 w-4` (standard)

## Express Conventions (api package)

**Middleware organization:**
Order in `app.ts`:
1. `helmet()` — security headers
2. `cors()` — CORS with env-configured origin
3. `express.json()` — body parsing (1mb limit)
4. `pinoHttp()` — request logging (redacts Authorization header)
5. `auditMiddleware` — attaches IP to `req.auditIp`
6. Route handlers under `/api`
7. 404 handler
8. `errorHandler` — global error handler (last)

**Controller/service separation:**
- Controllers: thin — validate input with Zod, call service, send response. No business logic.
- Services: all business logic, Prisma calls, audit logging. Return plain objects, never `res`/`req`.
- Routers: wire middleware + controller functions to HTTP methods. Also contain OpenAPI annotations.

**RBAC middleware:**
- `requireTeamMember()`, `requireEditor()`, `requireAdmin()` factory functions from `middleware/rbac.ts`
- Applied inline in router: `router.get("/...", authenticate, requireTeamMember(), controller.handler)`
- RBAC resolves `teamId` from URL params (`teamId` → `projectId` → `envId`, cascading lookup)

**Logging:**
- Pino logger from `lib/logger.ts` — pretty-printed in dev, JSON in production
- HTTP logging via `pino-http` in `app.ts`
- Application-level logging: `logger.error({ err }, "message")` structured format
- `no-console` ESLint rule set to `"warn"` — use `logger` for application code

## CLI Conventions

**Command structure:**
- Each command is a factory function returning a `Command`: `export function pullCommand(): Command`
- All commands registered in `src/index.ts` via `program.addCommand(pullCommand())`
- Action handler defined inline in `.action(async (...) => {...})`
- Auth check at top of every action: `if (!isAuthenticated()) { printError(...); process.exit(1); }`

**Output formatting:**
- Centralized in `lib/output.ts` — never use `console.log` directly for user-facing output
- Color helpers in `c` object: `c.key()` (cyan), `c.added()` (green), `c.removed()` (red), `c.changed()` (yellow)
- Status helpers: `printError()`, `printSuccess()`, `printWarn()`, `printInfo()` with Unicode symbols (✖ ✔ ⚠ ℹ)
- Loading state: `ora` spinner started before async call, `spinner.stop()` or `spinner.fail()` in catch
- Tabular data: `printTable(rows, columns)` utility

**Config storage:**
- User config at `~/.envguard/config.json` (mode `0o600`)
- Config directory `~/.envguard/` created with mode `0o700`
- Managed via `lib/config.ts` — `readConfig()`, `writeConfig()`, `clearAuth()`
- Per-project config stored in `.envguard.json` in the project working directory

**Error handling in CLI:**
- `handleApiError(err)` from `lib/api.ts` called in catch blocks
- Exits with `process.exit(1)` on unrecoverable errors
- Global catch in `index.ts` for unhandled promise rejections
