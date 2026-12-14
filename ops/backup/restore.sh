#!/bin/sh
# Restores a backup into an EMPTY database and the media bucket. See docs/ops/RUNBOOK.md §6.
#   restore.sh [time stamp]      default: the latest
# Needs the private key in the file named by AGE_IDENTITY_FILE.
set -eu -o pipefail

: "${AGE_IDENTITY_FILE:?set AGE_IDENTITY_FILE to the private key file}"
source="backup:$BACKUP_BUCKET"

tables=$(psql -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
if [ "$tables" != "0" ]; then
    echo "restore: the database is not empty; restore only into a new one" >&2
    exit 1
fi

stamp=${1:-$(rclone lsf --files-only -R "$source" | grep '/db.dump.age$' | sort | tail -n 1 | cut -d/ -f1)}
[ -n "$stamp" ] || { echo "restore: no backup found" >&2; exit 1; }
echo "restore: using $stamp"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
rclone copy "$source/$stamp" "$work"

age -d -i "$AGE_IDENTITY_FILE" "$work/db.dump.age" \
    | pg_restore --dbname="$PGDATABASE" --no-owner --exit-on-error --single-transaction
mkdir "$work/media"
age -d -i "$AGE_IDENTITY_FILE" "$work/media.tar.age" | tar -C "$work/media" -xf -
rclone copy "$work/media" "media:$MEDIA_BUCKET"

echo "restore: OK $stamp"
