#!/usr/bin/env bash
# Tests complets : isolation des données, puis parcours dans un navigateur.
# Nécessite Docker et Playwright (npm i -g playwright). N'utilise jamais la base de production.
set -euo pipefail
cd "$(dirname "$0")/.."
trap '[ -n "${APP:-}" ] && kill $APP 2>/dev/null; tests/local/down.sh' EXIT
tests/local/up.sh
[ -n "${SKIP_BUILD:-}" ] || npx next build >/dev/null
ENV_FILE=.env.test.local DEMO_PASSWORD=demo-locale-123 node scripts/demo.mjs >/dev/null
node --no-warnings tests/calculs.mjs
node tests/isolation.mjs
tests/local/up.sh
set -a; . ./.env.test.local; set +a
node_modules/.bin/next start -p 3100 >/tmp/moncoach-test.log 2>&1 & APP=$!
for _ in $(seq 60); do curl -sf localhost:3100/connexion >/dev/null && break; sleep 0.5; done
node tests/parcours.mjs
