FROM oven/bun:1.4.4-alpine AS deps

WORKDIR /app

COPY package.json bun.lock* ./
RUN bun install --production

FROM oven/bun:1.4.4-alpine AS build

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
RUN bun run build

FROM oven/bun:1.4.4-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000

RUN apk add --no-cache stress-ng

COPY --from=deps --chown=bun:bun /app/node_modules ./node_modules
COPY --from=build --chown=bun:bun /app/dist ./dist
COPY --chown=bun:bun package.json ./
COPY --chown=bun:bun drizzle ./drizzle
COPY --chown=bun:bun drizzle.config.ts ./
COPY --chown=bun:bun src/db ./src/db

USER bun

EXPOSE 3000

CMD ["bun", "run", "dist/index.js"]
