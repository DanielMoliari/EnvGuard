# EnvGuard — API Reference

Base URL: `http://localhost:3000/api`

All authenticated endpoints require:
```
Authorization: Bearer <token>
```
Token can be a **JWT access token** (web) or a **Personal Access Token** (CLI/integrations).

---

## Authentication

### `POST /auth/register`
Create a new user account and a personal team.

**Body**
```json
{
  "email": "jane@example.com",
  "name": "Jane Doe",
  "password": "min-8-chars"
}
```
**Response `201`**
```json
{
  "user": { "id": "...", "email": "...", "name": "..." },
  "accessToken": "<jwt>",
  "refreshToken": "<opaque>"
}
```

---

### `POST /auth/login`
**Body** `{ email, password }`

**Response `200`** `{ user, accessToken, refreshToken }`

---

### `POST /auth/refresh`
Exchange a refresh token for a new token pair (rotation).

**Body** `{ refreshToken }`

**Response `200`** `{ accessToken, refreshToken }`

---

### `POST /auth/logout`
Revoke the current refresh token.

**Body** `{ refreshToken }`

**Response `204`** No content.

---

### `GET /auth/me`
Return the authenticated user's profile.

**Response `200`** `{ id, email, name, createdAt }`

---

## Teams

### `POST /teams`
Create a new team.

**Body** `{ name, slug }`

**Response `201`** `{ id, name, slug, createdAt }`

---

### `GET /teams/:teamId`
Get team details and member list.

**Response `200`** `{ id, name, slug, members: [{ userId, role, user }] }`

---

### `POST /teams/:teamId/members`
Invite a user to the team.

**Body** `{ email, role: "ADMIN" | "EDITOR" | "VIEWER" }`

**Response `201`** `{ userId, teamId, role }`

---

### `PATCH /teams/:teamId/members/:userId`
Change a member's role.

**Body** `{ role }`

**Response `200`** `{ userId, teamId, role }`

---

### `DELETE /teams/:teamId/members/:userId`
Remove a member from the team.

**Response `204`** No content.

---

## Projects

### `GET /teams/:teamId/projects`
List all projects for a team.

**Response `200`** `{ projects: [{ id, name, slug, createdAt, environmentCount }] }`

---

### `POST /teams/:teamId/projects`
Create a project (auto-creates `development`, `staging`, `production` environments).

**Body** `{ name, slug }`

**Response `201`** `{ id, name, slug, teamId, environments: [...] }`

---

### `GET /teams/:teamId/projects/:projectId`
Get project details with environments.

**Response `200`** `{ id, name, slug, environments: [{ id, name, order, secretCount }] }`

---

### `PATCH /teams/:teamId/projects/:projectId`
Update project name or slug.

**Body** `{ name?, slug? }`

**Response `200`** Updated project object.

---

### `DELETE /teams/:teamId/projects/:projectId`
Delete a project and all its data.

**Response `204`** No content.

---

## Environments

### `POST /projects/:projectId/environments`
Create a custom environment.

**Body** `{ name, order? }`

**Response `201`** `{ id, projectId, name, order }`

---

### `PATCH /projects/:projectId/environments/:envId`
Rename or reorder an environment.

**Body** `{ name?, order? }`

**Response `200`** Updated environment object.

---

### `DELETE /projects/:projectId/environments/:envId`
Delete an environment and all its secrets.

**Response `204`** No content.

---

## Secrets

### `GET /environments/:envId/secrets`
List all secrets for an environment (values are decrypted for authorized users).

**Response `200`**
```json
{
  "secrets": [
    { "id": "...", "key": "DB_URL", "value": "postgres://...", "version": 3, "updatedAt": "..." }
  ]
}
```

---

### `POST /environments/:envId/secrets`
Create a new secret.

**Body** `{ key, value }`

**Response `201`** `{ id, key, version: 1, updatedAt }`

---

### `PUT /environments/:envId/secrets/:secretId`
Update a secret's value. Creates a version history entry.

**Body** `{ value }`

**Response `200`** `{ id, key, version, updatedAt }`

---

### `DELETE /environments/:envId/secrets/:secretId`
Delete a secret and its version history.

**Response `204`** No content.

---

### `GET /environments/:envId/secrets/:secretId/versions`
Retrieve version history for a secret.

**Response `200`** `{ versions: [{ version, changedBy, changedAt }] }`

---

## Audit Log

### `GET /teams/:teamId/audit-log`
Retrieve team audit log with optional filters.

**Query params**
- `userId` — filter by user
- `action` — filter by action type
- `from` / `to` — ISO 8601 date range
- `page`, `limit` — pagination (default limit: 50)

**Response `200`**
```json
{
  "entries": [
    { "id": "...", "action": "SECRET_UPDATED", "resource": "secret:abc", "user": {...}, "ip": "...", "createdAt": "..." }
  ],
  "total": 120,
  "page": 1
}
```

---

## Personal Access Tokens

### `GET /tokens`
List the authenticated user's PATs (no raw token values).

**Response `200`** `{ tokens: [{ id, name, lastUsedAt, expiresAt, createdAt }] }`

---

### `POST /tokens`
Create a new PAT. Raw token is returned **once only**.

**Body** `{ name, expiresIn? }` — `expiresIn` in seconds, omit for no expiry.

**Response `201`**
```json
{
  "token": "envguard_<256-bit-hex>",
  "meta": { "id": "...", "name": "...", "expiresAt": "..." }
}
```

---

### `DELETE /tokens/:tokenId`
Revoke a PAT immediately.

**Response `204`** No content.

---

## Share Links

### `POST /share-links`
Create a shareable, PIN-protected, time-limited link for an environment.

**Body**
```json
{
  "environmentId": "...",
  "expiresIn": 86400,
  "pin": "optional-4-digit",
  "maxAccesses": 5
}
```

**Response `201`**
```json
{
  "url": "https://envguard.app/share/<token>",
  "token": "<cuid>",
  "expiresAt": "2025-01-02T00:00:00Z"
}
```

---

### `GET /share/:token`
Access a share link without authentication. Returns decrypted secret keys and values.

**Body** (if PIN-protected) `{ pin }`

**Response `200`** `{ environment: { name }, secrets: [{ key, value }] }`

**Error responses:**
- `404` — token not found
- `403` — wrong PIN
- `410` — expired or max accesses reached

---

### `DELETE /share-links/:linkId`
Revoke a share link immediately.

**Response `204`** No content.

---

## Error Format

All errors follow a consistent envelope:

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid or expired token",
    "details": {}
  }
}
```

| HTTP | Code | Meaning |
|------|------|---------|
| 400 | `VALIDATION_ERROR` | Request body failed schema validation |
| 401 | `UNAUTHORIZED` | Missing or invalid token |
| 403 | `FORBIDDEN` | Authenticated but insufficient permissions |
| 404 | `NOT_FOUND` | Resource does not exist |
| 409 | `CONFLICT` | Duplicate slug, email already registered, etc. |
| 410 | `GONE` | Share link expired or exhausted |
| 500 | `INTERNAL_ERROR` | Unexpected server error |
