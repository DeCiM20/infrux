# Base stage for pnpm and node
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Build stage
FROM base AS build
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json tsconfig.base.json tsconfig.client.json tsconfig.server.json ./
COPY apps/backend/package.json ./apps/backend/
COPY apps/frontend/package.json ./apps/frontend/
COPY packages/storage/package.json ./packages/storage/
COPY packages/redis/package.json ./packages/redis/
COPY packages/trpc/package.json ./packages/trpc/

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

COPY packages ./packages
COPY apps/backend ./apps/backend
COPY apps/frontend ./apps/frontend

ARG VITE_BACKEND_URL=""
ENV VITE_BACKEND_URL=$VITE_BACKEND_URL

RUN pnpm exec turbo run build --filter=backend --filter=frontend --env-mode=loose
RUN pnpm deploy --filter=backend --prod --legacy /app/out
RUN cp -r /app/apps/frontend/dist /app/out/public

# Production stage
FROM node:22-alpine AS runtime
WORKDIR /app

RUN apk add --no-cache redis

ENV NODE_ENV=production
ENV PORT=7420
ENV DATA_DIR=/app/data
ENV STATIC_DIR=/app/public
ENV REDIS_URL=redis://127.0.0.1:6379

COPY --from=build --chown=node:node /app/out ./
COPY --chown=node:node docker-entrypoint.sh /app/docker-entrypoint.sh
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh && chmod +x /app/docker-entrypoint.sh \
  && mkdir -p /app/data/redis && chown -R node:node /app/data

USER node
EXPOSE 7420

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||7420)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
