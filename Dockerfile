FROM oven/bun:1.3

RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium chromium-sandbox ca-certificates wget fonts-liberation fonts-noto-cjk fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    CAPTURE_DATA_DIR=/app/data \
    CAPTURE_CONTAINER_BIND=1

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production \
    && mkdir /app/data \
    && chown bun:bun /app/data

COPY src ./src
COPY public ./public
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD wget --quiet --output-document=/dev/null "http://127.0.0.1:${PORT:-3000}/health" || exit 1
CMD ["bun", "./src/server/index.ts"]
