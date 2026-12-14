#!/bin/sh
# TC-207, TC-208, TC-209 and the local part of TC-210 (NFR-014, NFR-015).
set -eu
. "$(dirname "$0")/lib.sh"

# --- TC-207: settings ---
grep -q '^MaxRetentionSec=30day$' ops/journald.conf || fail "journal retention is not 30 days"
start_stack
base=https://localhost
grep -q 'driver: ${LOG_DRIVER:-journald}' compose.prod.yaml || fail "logs do not default to the journal"
ok "logs default to the journal, which keeps 30 days"

# Data to lose and get back: the bootstrap admin, a cuisine and an image object.
email=admin@prodtest.invalid
password=$(sed -n 's/^APP_BOOTSTRAP_ADMIN_PASSWORD=//p' "$work/env")
token() {
    web -H 'Content-Type: application/json' -d "{\"email\":\"$email\",\"password\":\"$password\"}" \
        "$base/api/v1/auth/login" | sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p'
}
created=$(web -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $(token)" -H 'Content-Type: application/json' \
    -d '{"nameEn":"Restore drill","nameKm":"restore-drill"}' "$base/api/v1/admin/cuisines")
[ "$created" = 201 ] || fail "could not create data: $created"
stack exec -T backup sh -c 'echo "image bytes" >/tmp/probe.jpg && rclone copyto /tmp/probe.jpg media:images/probe.jpg'

count_sql="SELECT (SELECT count(*) FROM users) || ' ' || (SELECT count(*) FROM cuisines) || ' ' \
|| (SELECT count(*) FROM audit_events) || ' ' || (SELECT count(*) FROM flyway_schema_history)"
rows() { stack exec -T db psql -U restaurant_booking -d restaurant_booking -tAc "$count_sql"; }
before=$(rows)

# A stand-in for the monitoring service.
cat >"$work/monitor.sh" <<'MON'
while true; do
    printf 'HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n' | nc -l -p 8099 | head -1 >>/tmp/calls
done
MON
monitor=$(stack run -d -T --name "$project-monitor" backup sh -c "$(cat "$work/monitor.sh")")
monitor_url="http://$project-monitor:8099"

# --- TC-208: the backup ---
stack exec -T -e HEARTBEAT_URL="$monitor_url/good" backup backup.sh >"$work/backup.log" 2>&1 \
    || { cat "$work/backup.log"; fail "backup failed"; }
files=$(stack exec -T backup rclone lsf -R --files-only backup:backups | sed 's|.*/||' | sort | tr '\n' ' ')
[ "$files" = "db.dump.age media.tar.age " ] || fail "stored files: $files"
stack exec -T backup sh -c 'rclone cat "backup:backups/$(rclone lsf --dirs-only backup:backups | head -1)db.dump.age" | head -c 21' \
    | grep -q 'age-encryption.org' || fail "the dump is not encrypted"
stack exec -T backup sh -c 'age-keygen -o /tmp/other.key && rclone copy backup:backups /tmp/b \
    && ! age -d -i /tmp/other.key /tmp/b/*/db.dump.age >/tmp/plain' || fail "another key can read the backup"
ok "database and images arrive encrypted; another key cannot read them"

# --- TC-210, local part: success and failure are both reported ---
stack exec -T -e HEARTBEAT_FAIL_URL="$monitor_url/failed" -e BACKUP_BUCKET=no-such-bucket backup backup.sh \
    >"$work/failed.log" 2>&1 && fail "a backup to a missing bucket succeeded"
calls=$(docker exec "$monitor" cat /tmp/calls | awk '{print $2}' | tr '\n' ' ')
[ "$calls" = "/good /failed " ] || fail "monitor calls: $calls"
docker rm -f "$monitor" >"$work/rm.log"
ok "a good and a failed backup are each reported"

# --- TC-207: files older than 30 days go, newer ones stay ---
stack exec -T backup sh -c 'mkdir -p /tmp/age && echo x >/tmp/age/old && echo x >/tmp/age/new \
    && touch -d "$(date -u -d "@$(($(date +%s) - 31 * 86400))" "+%Y-%m-%d %H:%M:%S")" /tmp/age/old \
    && rclone copy /tmp/age backup:backups/prune && prune.sh backup:backups/prune'
left=$(stack exec -T backup rclone lsf backup:backups/prune | tr '\n' ' ')
[ "$left" = "new " ] || fail "after the clean-up: $left"
ok "the clean-up removes files older than 30 days only"

# --- TC-209: lose the database and the images, restore, compare ---
start=$(date +%s)
stack rm -sf caddy web api db
docker volume rm "${project}_db-data" >"$work/rm.log"
stack exec -T backup rclone delete media:images
stack up -d --wait db
# compose run cannot mount a single extra file with --no-deps on every version, so the key is passed on stdin.
stack run --rm -T -e AGE_IDENTITY_FILE=/tmp/key backup sh -c 'cat >/tmp/key && restore.sh' <"$work/key.txt" \
    || fail "restore failed"
stack up -d --wait
seconds=$(($(date +%s) - start))
after=$(rows)
[ "$after" = "$before" ] || fail "rows before: $before, after: $after"
[ "$(stack exec -T backup rclone cat media:images/probe.jpg)" = "image bytes" ] || fail "image not restored"
[ -n "$(token)" ] || fail "cannot sign in after the restore"
ok "restore: rows ($after) and images match, sign-in works, $seconds s"

stack run --rm -T -e AGE_IDENTITY_FILE=/tmp/key backup sh -c 'cat >/tmp/key && restore.sh' <"$work/key.txt" \
    >"$work/again.log" 2>&1 && fail "restore overwrote a database that is in use"
grep -q 'not empty' "$work/again.log" || fail "unexpected: $(cat "$work/again.log")"
ok "restore refuses a database that is not empty"

echo "backup_test: all passed"
