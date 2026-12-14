#!/bin/sh
# Load test of NFR-007 on a throwaway stack (SPEC-007 §2.1). Needs .env. PERF_WARMUP and PERF_DURATION shorten a trial.
set -eu
cd "$(dirname "$0")/.."

stack() {
    DB_PORT=15432 API_PORT=18080 docker compose -p restaurant-booking-perf -f compose.yaml -f compose.perf.yaml "$@"
}
trap 'stack --profile load down -v --remove-orphans' EXIT

stack --profile load down -v --remove-orphans
stack up -d --build --wait db api
for file in seed check; do
    stack exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <"perf/$file.sql"
done
stack --profile load run --rm k6
