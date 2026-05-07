# Testing Patterns

**Analysis Date:** 2026-05-07

## Test Framework

**Runner:** Vitest (v4.1.5) — used in both `packages/api` and `packages/cli`

**Assertion library:** Vitest built-in (`expect`) — same API as Jest

**Coverage:** `@vitest/coverage-v8` installed in `packages/api`

**No test framework installed in `packages/web`** — the web package has no `test` script and no test dependencies.

**Run commands:**
```bash
# From repo root
pnpm test                     # runs vitest in all packages recursively

# From packages/api/
pnpm test                     # vitest run (single pass)
pnpm test:watch               # vitest (watch mode)

# From packages/cli/
pnpm test                     # vitest run (single pass)
pnpm test:watch               # vitest
```

No `vitest.config.*` file exists in either package — Vitest runs with defaults, picking up test files matching `**/*.test.ts` or `**/*.spec.ts`.

## Test File Locations and Naming

**Location pattern:** `src/__tests__/` directory within each package (not co-located with source files)

**Actual test files:**
- `packages/api/src/__tests__/crypto.test.ts`
- `packages/cli/src/__tests__/dotenv.test.ts`

**Naming:** `<module-name>.test.ts` matching the name of the lib file under test.

## Test Coverage

**What IS tested:**

`packages/api/src/__tests__/crypto.test.ts` — tests the pure cryptographic functions in `packages/api/src/lib/crypto.ts`:
- `encrypt` / `decrypt` round-trip
- Random IV uniqueness (different ciphertext each call)
- Edge cases: empty string, max-length string (65536 chars)
- Tampered ciphertext throws
- Wrong master key throws
- `hashToken` — hex output format, determinism, collision resistance
- `generateToken` — output length, uniqueness across 100 tokens
- `timingSafeStringEqual` — equal strings, differing last char, length mismatch

`packages/cli/src/__tests__/dotenv.test.ts` — tests the pure parsing/serialization functions in `packages/cli/src/lib/dotenv.ts`:
- `parseDotEnv` — simple pairs, comments, blank lines, double-quoted values, single-quoted values, empty values, values with `=` signs, missing `=` sign
- `serializeDotEnv` — plain entries, values with spaces get quoted, round-trip through parse→serialize
- `diffEnvs` — added keys, removed keys, changed values, unchanged keys, identical inputs return empty arrays

**What is NOT tested (significant gaps):**

- **All Express route handlers** — no HTTP-level integration tests. `@types/supertest` and `supertest` are installed in `packages/api` devDependencies but no supertest tests exist.
- **All API service functions** — `auth.service.ts`, `secrets.service.ts`, `projects.service.ts`, `environments.service.ts`, `teams.service.ts`, `share.service.ts`, `audit.service.ts`, `tokens.service.ts` — none tested.
- **Middleware** — `authenticate.ts`, `rateLimiter.ts`, `rbac.ts`, `auditLogger.ts`, `errorHandler.ts` — none tested.
- **Prisma interactions** — no database integration tests. All service logic that hits the DB is untested.
- **JWT signing/verification** in `authenticate.ts`
- **Refresh token rotation logic** — security-critical path with no test coverage.
- **Web package** — zero tests. No test runner installed.
- **CLI commands** — `pull.ts`, `push.ts`, `login.ts`, `logout.ts`, `diff.ts`, `projects.ts`, `whoami.ts` — none tested.
- **CLI lib** — `api.ts`, `config.ts`, `project.ts`, `prompt.ts`, `output.ts` — none tested (only `dotenv.ts` is covered).

## Testing Patterns

**Suite organization:**
```typescript
import { describe, it, expect } from "vitest";

describe("encrypt / decrypt", () => {
  it("round-trips a plain string", () => {
    // arrange
    const plaintext = "super-secret-value";
    // act
    const { encryptedValue, iv } = encrypt(plaintext, MASTER_KEY);
    // assert
    expect(decrypt(encryptedValue, iv, MASTER_KEY)).toBe(plaintext);
  });

  it("throws on tampered ciphertext", () => {
    const { encryptedValue, iv } = encrypt("original", MASTER_KEY);
    const tampered = encryptedValue.slice(0, -2) + "00";
    expect(() => decrypt(tampered, iv, MASTER_KEY)).toThrow();
  });
});
```

**What is tested:** Only pure functions with no external dependencies (no network, no DB, no filesystem). Both test files test library utility modules that take inputs and return outputs.

**Test data:** Inline constants — no fixtures or factory files. Example:
```typescript
const MASTER_KEY = "0000000000000000000000000000000000000000000000000000000000000000";
```

**Async testing:** Not used yet — all existing tests are synchronous.

**Error path testing:** Uses `expect(() => fn()).toThrow()` for functions that should throw.

**Iteration in tests:** Some tests use a `for...of` loop over an array of inputs:
```typescript
const values = ["", "short", "a".repeat(65536)];
for (const v of values) {
  const { encryptedValue, iv } = encrypt(v, MASTER_KEY);
  expect(decrypt(encryptedValue, iv, MASTER_KEY)).toBe(v);
}
```

**No mocking:** No `vi.mock()`, `vi.fn()`, or `vi.spyOn()` used anywhere. This is consistent with only testing pure functions.

## CI Testing

No CI pipeline configured. There is no `.github/workflows/` directory. Tests run manually only via `pnpm test`.

## Assessment

**Overall coverage: Very low.** Only 2 test files exist across the entire monorepo, covering approximately 2 pure utility modules out of ~50+ source files.

**Coverage quality for what IS tested:** High. The two tested modules (`crypto.ts` and `dotenv.ts`) have thorough edge-case coverage including error paths, randomness properties, and round-trip invariants.

**Critical untested paths (by risk level):**
1. **High** — Refresh token rotation (`middleware/authenticate.ts:rotateRefreshToken`) — security-critical, theft detection logic
2. **High** — RBAC enforcement (`middleware/rbac.ts`) — determines access control
3. **High** — Secret encryption/decryption in `secrets.service.ts` — calls tested `crypto.ts` but service-level integration is untested
4. **High** — Auth endpoints — no integration tests for register/login/logout/refresh flows
5. **Medium** — Share link PIN verification in `share.service.ts`
6. **Medium** — CLI `pull`/`push` commands — no unit or integration tests

**Recommendations for adding tests:**

For services: use a test database or mock Prisma via `vitest`'s `vi.mock("../../lib/prisma.js")`.

For HTTP integration: `supertest` is already installed in `packages/api`. Add tests in `src/__tests__/` mounting the Express app:
```typescript
import request from "supertest";
import app from "../app.js";

describe("POST /api/auth/login", () => {
  it("returns 401 for invalid credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "x@x.com", password: "wrong" });
    expect(res.status).toBe(401);
  });
});
```

For the web package: Vitest + `@testing-library/react` would be the natural addition, consistent with the existing Vitest setup in other packages.
