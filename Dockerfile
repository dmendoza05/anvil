FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS development-dependencies-env
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS production-dependencies-env
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod

FROM base AS build-env
COPY . .
COPY --from=development-dependencies-env /app/node_modules ./node_modules
RUN pnpm run build

FROM base
ENV NODE_ENV=production
ENV DATA_DIR=/app/data
COPY package.json pnpm-lock.yaml ./
COPY --from=production-dependencies-env /app/node_modules ./node_modules
COPY --from=build-env /app/build ./build
# The resume-writing guide the OpenRouter agent reads.
COPY .claude/skills ./.claude/skills
RUN mkdir -p /app/data && chown node:node /app/data
USER node
# Your SQLite database lives here: mount a volume so it survives rebuilds.
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["pnpm", "run", "start"]
