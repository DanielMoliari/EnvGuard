FROM node:20-alpine AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate

# ── Dependencies ──────────────────────────────────────────────────────────────
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/api/package.json ./packages/api/
RUN pnpm install --frozen-lockfile --filter @envguard/api

# ── Build ─────────────────────────────────────────────────────────────────────
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/api/node_modules ./packages/api/node_modules
COPY tsconfig.json ./
COPY packages/api ./packages/api
WORKDIR /app/packages/api
RUN pnpm run build

# ── Production image ──────────────────────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup -g 1001 -S nodejs && adduser -S envguard -u 1001

COPY --from=build --chown=envguard:nodejs /app/packages/api/dist ./dist
COPY --from=build --chown=envguard:nodejs /app/packages/api/src/generated ./src/generated
COPY --from=build --chown=envguard:nodejs /app/packages/api/package.json ./
COPY --from=build --chown=envguard:nodejs /app/packages/api/node_modules ./node_modules

USER envguard

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["node", "dist/index.js"]
