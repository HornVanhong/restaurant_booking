#!/bin/sh
# One backup: database dump and images, each encrypted with the public key, stored under a time stamp.
set -eu -o pipefail

report() { # $1: URL, may be empty
    [ -z "$1" ] || wget -q -T 20 -O /dev/null "$1" || echo "backup: could not reach the monitoring service"
}

work=$(mktemp -d)
finish() {
    status=$?
    rm -rf "$work"
    if [ "$status" -ne 0 ]; then
        echo "backup: FAILED"
        report "${HEARTBEAT_FAIL_URL:-}"
    fi
}
trap finish EXIT

stamp=$(date -u +%Y%m%dT%H%M%SZ)
target="backup:$BACKUP_BUCKET"

pg_dump --format=custom | age -r "$AGE_RECIPIENT" >"$work/db.dump.age"
mkdir "$work/media"
rclone copy "media:$MEDIA_BUCKET" "$work/media"
tar -C "$work/media" -cf - . | age -r "$AGE_RECIPIENT" >"$work/media.tar.age"

rclone copyto "$work/media.tar.age" "$target/$stamp/media.tar.age"
# The dump goes last: a time stamp with a dump is a complete backup.
rclone copyto "$work/db.dump.age" "$target/$stamp/db.dump.age"

# Old ones are removed only after a new one is safe.
prune.sh "$target"

echo "backup: OK $stamp"
report "${HEARTBEAT_URL:-}"
