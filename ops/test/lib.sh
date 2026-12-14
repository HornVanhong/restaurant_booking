# Sourced by the tests: a production stack on localhost with throwaway secrets, in its own Compose project.
# It needs ports 80 and 443 and removes everything it created, volumes included, when the test ends.
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
CURL_IMAGE=curlimages/curl:8.17.0
project=restaurant-booking-prodtest

stack() {
    docker compose -p "$project" --env-file "$work/env" -f compose.prod.yaml -f ops/test/compose.local.yaml "$@"
}

fail() {
    echo "FAIL: $*" >&2
    exit 1
}
ok() { echo "ok - $*"; }

cleanup() {
    status=$?
    [ "$status" -eq 0 ] || stack logs --tail 40 api caddy backup || true
    stack down -v --remove-orphans || true
    rm -rf "$work"
}

secret() { openssl rand -hex "$1"; }

start_stack() {
    trap cleanup EXIT
    stack_env
    stack down -v --remove-orphans
    stack build -q
    stack run --rm --no-deps -T backup age-keygen >"$work/key.txt"
    echo "AGE_RECIPIENT=$(sed -n 's/^# public key: //p' "$work/key.txt")" >>"$work/env"
    stack up -d --wait storage db
    for bucket in images backups; do
        stack run --rm -T backup rclone mkdir "media:$bucket" --s3-no-check-bucket=false
    done
    stack up -d --wait
}

stack_env() {
    access=$(secret 8)
    key=$(secret 24)
    cat >"$work/env" <<ENV
SITE_ADDRESS=localhost
LOG_DRIVER=json-file
DB_PASSWORD=$(secret 24)
APP_JWT_SECRET=$(openssl rand -base64 48 | tr -d '\n')
APP_BOOTSTRAP_ADMIN_EMAIL=admin@prodtest.invalid
APP_BOOTSTRAP_ADMIN_PASSWORD=$(secret 16)
APP_MEDIA_S3_ENDPOINT=http://storage:7070
APP_MEDIA_S3_REGION=us-east-1
APP_MEDIA_S3_BUCKET=images
APP_MEDIA_S3_ACCESS_KEY=$access
APP_MEDIA_S3_SECRET_KEY=$key
BACKUP_S3_ENDPOINT=http://storage:7070
BACKUP_S3_REGION=us-east-1
BACKUP_S3_BUCKET=backups
BACKUP_S3_ACCESS_KEY=$access
BACKUP_S3_SECRET_KEY=$key
AGE_RECIPIENT=replaced-once-the-key-pair-exists
ENV
}

# curl through the edge from this machine. -k: the certificate for localhost is Caddy's own.
web() { curl -sk --max-time 20 "$@"; }
