# Base stage for pnpm and node
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Build stage
FROM base AS build
WORKDIR /app

# Copy only workspace configuration and lockfile
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./

# Copy workspace package.json files
COPY apps/backend/package.json ./apps/backend/
COPY packages/storage/package.json ./packages/storage/
COPY packages/redis/package.json ./packages/redis/
COPY packages/trpc/package.json ./packages/trpc/

# Install dependencies with cache mount
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

# Copy the rest of the application code
COPY . .

# Build the backend and its workspace dependencies
RUN pnpm exec turbo run build --filter=backend --env-mode=loose

# Deploy the backend to a separate directory for production
RUN pnpm deploy --filter=backend --prod --legacy /app/out

# Production stage
FROM node:22-alpine AS runtime
WORKDIR /app

ENV DATA_DIR=/app/data

# Copy the self-contained app from the build stage and prepare writable data directory
COPY --from=build /app/out ./
RUN mkdir -p /app/data && chown -R node:node /app/data

USER node

CMD ["node", "dist/index.js"]
