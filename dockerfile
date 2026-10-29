# ----------------------------------------------------
# Base Stage
# ----------------------------------------------------
FROM oven/bun:1-alpine AS base
WORKDIR /app

# ----------------------------------------------------
# Install Dependencies Stage
# ----------------------------------------------------
FROM base AS install
RUN mkdir -p /temp/prod
COPY package.json bun.lock* /temp/prod/
RUN cd /temp/prod && bun install --frozen-lockfile --production

# ----------------------------------------------------
# Prerelease / Build Stage (Jika butuh kompilasi TS)
# ----------------------------------------------------
FROM base AS prerelease
COPY --from=install /temp/prod/node_modules node_modules
COPY . .

# ----------------------------------------------------
# Production Release Stage
# ----------------------------------------------------
FROM base AS release
ENV NODE_ENV=production

# Gunakan non-root user bawaan Bun untuk keamanan
USER bun

# Copy dependensi & source code
COPY --from=install /temp/prod/node_modules node_modules
COPY --from=prerelease /app/src ./src
COPY --from=prerelease /app/package.json .

EXPOSE 3000/tcp

# Jalankan entry point langsung dengan Bun
ENTRYPOINT [ "bun", "run", "src/index.ts" ]