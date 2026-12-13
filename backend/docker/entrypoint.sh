#!/bin/sh
# Applies pending migrations, optionally loads demo data into an empty
# database, then starts the API.
set -e

npx prisma migrate deploy

if [ "$SEED_DEMO_DATA" = "true" ]; then
  npx tsx prisma/seed-if-empty.ts
fi

exec node dist/server.js
