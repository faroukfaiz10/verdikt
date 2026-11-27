# syntax=docker/dockerfile:1

FROM node:24.22.1-alpine AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ARG TURBO_VERSION=2.11.10
RUN corepack enable pnpm && npm install -g turbo@${TURBO_VERSION}

FROM base AS pruner
WORKDIR /app
COPY . .
RUN turbo prune server --docker

FROM base AS builder
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY --from=pruner /app/out/json/ ./
RUN pnpm install --frozen-lockfile --no-runtime
COPY --from=pruner /app/out/full/ ./
RUN pnpm turbo build --filter=server
RUN pnpm deploy --filter=server --prod /app/deploy

FROM node:24.22.1-alpine AS runner
ARG VERDIKT_APP_VERSION=0.0.0
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV VERDIKT_APP_VERSION=${VERDIKT_APP_VERSION}
COPY --from=builder --chown=node:node /app/deploy ./
# The blob store's folder, owned by node so a fresh volume mounted on it is too.
RUN mkdir -p /var/lib/verdikt/blobs && chown node:node /var/lib/verdikt/blobs
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ready > /dev/null || exit 1
CMD ["node", "--enable-source-maps", "dist/main.js"]
