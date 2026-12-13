# Jan Sampark API — container image
# Developed by NKSKILLEDGE Private Limited
#
# Build:  docker build -t jansampark-api ./backend
# Run:    see docker-compose.yml (profile "full") and docs/DEPLOYMENT.md

FROM node:24-alpine AS build
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
RUN apk add --no-cache openssl
ENV NODE_ENV=production \
    PORT=4000 \
    TZ=Asia/Kolkata
WORKDIR /app

# The Prisma CLI (migrations) and tsx (optional demo seeding) are dev
# dependencies, so the full node_modules is carried over. A slimmer image can
# prune dev dependencies and run migrations from the CI pipeline instead.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/generated ./src/generated
COPY package.json prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
COPY src ./src
COPY docker/entrypoint.sh ./docker/entrypoint.sh

RUN mkdir -p /app/storage && chown -R node:node /app/storage && chmod +x ./docker/entrypoint.sh
USER node

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/health || exit 1

ENTRYPOINT ["./docker/entrypoint.sh"]
