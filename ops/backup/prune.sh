#!/bin/sh
# Deletes backup files older than 30 days (NFR-015). $1: an rclone path.
set -eu
rclone delete --min-age 30d "$1"
rclone rmdirs --leave-root "$1"
