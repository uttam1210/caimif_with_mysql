# syntax=docker/dockerfile:1

# ==============================================================================
# Stage 1: Install full dependencies (includes Prisma CLI, TypeScript, Tailwind)
# ==============================================================================
FROM node:22-bookworm-slim AS deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# ==============================================================================
# Stage 2: Install production-only dependencies for a smaller runtime image
# ==============================================================================
FROM node:22-bookworm-slim AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ==============================================================================
# Stage 3: Generate Prisma Client and build the Next.js application
# ==============================================================================
FROM node:22-bookworm-slim AS builder
WORKDIR /app

# OpenSSL & CA certs ensure Prisma schema engine / build tooling work cleanly.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# prisma.config.ts evaluates process.env["DATABASE_URL"] during `prisma generate`.
# Scoped strictly to this build stage so real credentials are never baked into
# the final runtime image.
ENV DATABASE_URL="mysql://build:build@localhost:3306/caimif"

RUN npx prisma generate && npm run build

# ==============================================================================
# Stage 4: Production runtime (non-root)
# ==============================================================================
FROM node:22-bookworm-slim AS runner
WORKDIR /app

# CA certificates are required for outbound HTTPS calls (e.g., AWS S3 uploads).
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Create dedicated non-root user/group for container security.
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

# Copy production node_modules, built Next.js artifacts, public assets, and
# the generated Prisma client (output to ./prisma/generated/prisma).
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

# Ensure Next.js image/ISR cache directory is writable by non-root user.
RUN mkdir -p /app/.next/cache && chown -R nextjs:nodejs /app/.next

USER nextjs

EXPOSE 3000

# Lightweight Node HTTP probe (avoids adding curl to the runtime image).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Invoke Next.js directly with Node so PID 1 receives SIGTERM cleanly.
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
