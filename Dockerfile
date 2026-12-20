# Aplikasi kasir (server Express + tampilan React hasil build) dalam satu image.
# Dipakai oleh deploy/docker-compose.yml; database SQLite disimpan di volume /data.
FROM node:24-bookworm-slim AS build
WORKDIR /app
# Cadangan bila binary siap pakai better-sqlite3 tidak tersedia dan harus dikompilasi.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    DB_FILE=/data/kasir.sqlite \
    BACKUP_DIR=/data/backups \
    PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/server/package.json ./server/
COPY --from=build --chown=node:node /app/server/dist ./server/dist
COPY --from=build --chown=node:node /app/web/dist ./web/dist
RUN mkdir -p /data && chown node:node /data
USER node
WORKDIR /app/server
EXPOSE 3000
CMD ["node", "dist/src/index.js"]
