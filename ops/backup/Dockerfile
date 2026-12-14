# Nightly backup of the database and the images (NFR-014, SPEC-008 §2.5).
FROM alpine:3.25
RUN apk add --no-cache age rclone postgresql18-client
COPY backup.sh restore.sh prune.sh /usr/local/bin/
RUN chmod 755 /usr/local/bin/*.sh \
 && echo '0 20 * * * /usr/local/bin/backup.sh >>/proc/1/fd/1 2>&1' >/etc/crontabs/root
# 20:00 UTC is 03:00 in Cambodia, after the retention job.
CMD ["crond", "-f", "-l", "8"]
