# BichoVerso — app (public/) + push server (server/) in one small image.
#   docker build -t bichoverso .
#   docker run -d --name bichoverso -p 8080:8080 -v bicho-data:/app/server/data --restart unless-stopped bichoverso
FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0 \
    DATA_DIR=/app/server/data

WORKDIR /app

# dependencies first (better layer caching)
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force

COPY server ./server
COPY public ./public

# data dir (VAPID keys + device store) owned by the unprivileged user; mount a volume here to keep it
RUN mkdir -p /app/server/data && chown -R node:node /app/server/data
USER node

EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" >/dev/null || exit 1

CMD ["node", "server/index.js"]
