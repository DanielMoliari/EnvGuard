# EnvGuard — Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENTS                                  │
│                                                                  │
│   ┌──────────────────┐          ┌──────────────────────────┐    │
│   │   Web Dashboard  │          │       CLI (envguard)      │    │
│   │  React SPA/Vite  │          │  Node.js · Commander.js  │    │
│   └────────┬─────────┘          └────────────┬─────────────┘    │
│            │ JWT (Bearer)                     │ PAT (Bearer)     │
└────────────┼─────────────────────────────────┼─────────────────-┘
             │                                 │
             ▼                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                      REST API (Express)                          │
│                     packages/api · port 3000                     │
│                                                                  │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────────┐  │
│  │  Auth Layer │  │  Route Layer │  │  Encryption Service    │  │
│  │  JWT + PAT  │  │  Zod + RBAC  │  │  AES-256-GCM (crypto)  │  │
│  └─────────────┘  └──────────────┘  └────────────────────────┘  │
│                                                                  │
└──────────────────────────────┬──────────────────────────────────┘
                               │ Prisma ORM
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                        PostgreSQL                                │
│                                                                  │
│  users · teams · team_members · projects · environments          │
│  secrets · secret_versions · audit_logs                          │
│  personal_access_tokens · share_links · refresh_tokens          │
└─────────────────────────────────────────────────────────────────┘
```

---

## Encryption Flow (AES-256-GCM)

Every secret value is encrypted before it ever touches the database. Plaintext never persists.

```
WRITE SECRET
─────────────────────────────────────────────────────────────
User submits { key: "DB_PASS", value: "hunter2" }
                    │
                    ▼
  crypto.randomBytes(12) → IV (96-bit, unique per write)
                    │
                    ▼
  AES-256-GCM encrypt(value, MASTER_ENCRYPTION_KEY, IV)
  → { encryptedValue: <hex>, authTag: <hex appended> }
                    │
                    ▼
  DB stores: { key, encryptedValue, iv, version }
  Plaintext is discarded — never logged, never stored


READ SECRET
─────────────────────────────────────────────────────────────
DB returns: { encryptedValue, iv }
                    │
                    ▼
  AES-256-GCM decrypt(encryptedValue, MASTER_ENCRYPTION_KEY, IV)
  → plaintext value (returned in API response only)
```

**Key management:**
- `MASTER_ENCRYPTION_KEY` is a 256-bit key stored as an env var on the server.
- It is never stored in the database and never sent to clients.
- Each secret has its own random IV — two identical values produce different ciphertexts.
- The GCM auth tag is appended to the ciphertext, providing tamper detection.
- Future: key rotation support via versioned key IDs stored alongside each secret.

---

## Authentication Flow (JWT Access + Refresh Token Rotation)

```
LOGIN
─────────────────────────────────────────────────────────────
POST /auth/login { email, password }
  → bcrypt.compare(password, passwordHash)
  → generate accessToken  (JWT, 15min, signed with JWT_SECRET)
  → generate refreshToken (random 256-bit, hashed, stored in DB)
  → return { accessToken, refreshToken }


AUTHENTICATED REQUEST
─────────────────────────────────────────────────────────────
GET /projects
  Authorization: Bearer <accessToken>
  → verify JWT signature + expiry
  → attach user to request context
  → proceed to route handler


TOKEN REFRESH (rotation)
─────────────────────────────────────────────────────────────
POST /auth/refresh { refreshToken }
  → hash(refreshToken) → look up in refresh_tokens table
  → verify not revoked + not expired
  → revoke old refresh token (mark revokedAt)
  → issue new accessToken + new refreshToken (rotation)
  → return { accessToken, refreshToken }


LOGOUT
─────────────────────────────────────────────────────────────
POST /auth/logout { refreshToken }
  → mark refresh token as revoked in DB
  → client discards both tokens
```

**Security properties:**
- Access tokens are short-lived (15min) — stolen tokens self-expire quickly.
- Refresh token rotation: each use issues a new token and revokes the old one.
- Refresh token reuse detection: if an already-revoked token is presented, all user sessions can be invalidated.

---

## CLI Authentication Flow (Personal Access Tokens)

```
SETUP (one-time)
─────────────────────────────────────────────────────────────
envguard login
  → opens browser to dashboard (or prompts email/password)
  → user creates a PAT with a name (e.g. "laptop-dev")
  → token displayed ONCE: envguard_<random_256bit_hex>
  → CLI stores token in ~/.config/envguard/config.json


REQUEST
─────────────────────────────────────────────────────────────
envguard pull --project my-app --env production
  → reads PAT from ~/.config/envguard/config.json
  → GET /secrets?project=my-app&env=production
     Authorization: Bearer <PAT>
  → API hashes PAT → looks up in personal_access_tokens
  → updates lastUsedAt
  → returns decrypted secrets
  → CLI writes to .env (or injects into process.env)
```

**PAT security:**
- Raw token is shown once and never stored. Only the SHA-256 hash is persisted.
- PATs can have optional expiry dates.
- PATs can be revoked individually from the dashboard.
- Each PAT use is recorded in the audit log.

---

## Share Link Flow

```
CREATE LINK
─────────────────────────────────────────────────────────────
POST /share-links { environmentId, expiresIn, pin?, maxAccesses? }
  → generate random token (cuid)
  → if pin provided: bcrypt.hash(pin) → store pinHash
  → store { token, environmentId, expiresAt, pinHash, maxAccesses }
  → return { url: "https://envguard.app/share/<token>", token }


ACCESS LINK (no account needed)
─────────────────────────────────────────────────────────────
GET /share/:token
  (+ optional body { pin } if link has a PIN)

  → look up token in share_links
  → check: not revoked, not expired, accessCount < maxAccesses
  → if pinHash: bcrypt.compare(pin, pinHash)
  → increment accessCount
  → return decrypted secrets for that environment
  → record SHARE_LINK_ACCESSED in audit log
```

**Share link security:**
- Token is a random cuid — unguessable.
- Optional PIN adds a second factor for sensitive shares.
- Optional expiry (e.g. 24h) enforces time-limited access.
- Optional `maxAccesses` limits how many times the link can be used.
- Share links are scoped to one environment — not the whole project.
- Links can be manually revoked from the dashboard at any time.
