FROM node:24-bookworm-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg tini \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./

# Everything, including the test tools. Also builds the site.
FROM base AS dev
RUN npm ci --no-fund --no-audit
COPY . .

FROM dev AS site
# Written in the canonical and language links of the pages.
ARG PUBLIC_URL=http://localhost:3400
RUN npm run build:web

FROM base AS production
ENV NODE_ENV=production
RUN npm ci --omit=dev --no-fund --no-audit && npm cache clean --force
COPY assets assets
COPY migrations migrations
COPY src src
COPY templates templates
COPY --from=site /app/web/dist web/dist
USER node
ENTRYPOINT ["tini", "--"]
CMD ["node", "src/entrypoints/api.ts"]
