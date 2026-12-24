#!/usr/bin/env bash
# Démarre une base de test jetable (Docker requis). Arrêt : tests/local/down.sh
set -euo pipefail
cd "$(dirname "$0")"
./down.sh
SECRET=secret-de-test-local-de-plus-de-32-caracteres
DB=127.0.0.1:54322/postgres
docker run -d --name moncoach-db --network host -e POSTGRES_PASSWORD=postgres postgres:17-alpine -p 54322 -c listen_addresses=127.0.0.1 >/dev/null
export PGPASSWORD=postgres
sql() { docker exec -i -e PGPASSWORD=postgres moncoach-db psql -h 127.0.0.1 -p 54322 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
for _ in $(seq 60); do sql -c 'select 1' >/dev/null 2>&1 && break; sleep 0.5; done
sql < roles.sql
docker run -d --name moncoach-auth --network host \
  -e GOTRUE_API_HOST=127.0.0.1 -e PORT=54399 -e GOTRUE_DB_DRIVER=postgres \
  -e DATABASE_URL="postgres://supabase_auth_admin:postgres@$DB" \
  -e API_EXTERNAL_URL=http://127.0.0.1:54321/auth/v1 -e GOTRUE_SITE_URL=http://localhost:3100 \
  -e GOTRUE_JWT_SECRET=$SECRET -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
  -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true \
  supabase/gotrue:v2.180.0 >/dev/null
for _ in $(seq 60); do curl -sf http://127.0.0.1:54399/health >/dev/null && break; sleep 0.5; done
for f in ../../supabase/migrations/*.sql; do sql < "$f"; done
docker run -d --name moncoach-rest --network host -e PGRST_SERVER_HOST=127.0.0.1 -e PGRST_SERVER_PORT=54301 \
  -e PGRST_DB_URI="postgres://authenticator:postgres@$DB" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon \
  -e PGRST_JWT_SECRET=$SECRET -e PGRST_DB_MAX_ROWS=1000 postgrest/postgrest:v12.2.12 >/dev/null
node env.mjs
nohup node gateway.mjs >/dev/null 2>&1 & echo $! > .gateway.pid
for _ in $(seq 60); do curl -sf http://127.0.0.1:54321/rest/v1/app_settings?select=id >/dev/null && break; sleep 0.5; done
curl -sf "http://127.0.0.1:54321/rest/v1/app_settings?select=app_name"; echo " base de test prête"
