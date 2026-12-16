# Runbook

For the single production server of SPEC-008. **Nothing here is done without the owner's explicit approval to deploy.** The stack has been tested on a laptop only; no server, bucket or domain exists yet.

## 1. Before the first deployment

Gates that are still open (see `TODO.md`):

- Native-speaker review of the Khmer text (CHORE-013).
- Screen-reader review (CHORE-014).
- A passing CI run on a GitHub remote (CHORE-011).
- The owner's legal check of the retention and deletion rules.

To arrange:

| What | Notes |
|---|---|
| Server | 2 vCPU, 4 GB, Ubuntu LTS, Singapore |
| Domain | An `A` record (and `AAAA` if used) pointing at the server |
| Image bucket | Private, no public access, its own key |
| Backup bucket | At a **different provider**, its own key. Turn on versioning or object lock there if offered: the server's key can delete, so a broken-into server could delete backups |
| Backup key pair | On your own computer: `age-keygen -o backup-key.txt`. Keep the file offline, with a second copy. **Without it no backup can be read** |
| Monitoring service | One that checks URLs and expects a regular "heartbeat" call, with email alerts |

Enter passwords and keys on the server yourself. Do not send them to anyone, including an AI assistant.

## 2. Server setup

```bash
# Firewall: SSH and the web only.
ufw default deny incoming && ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable
# /etc/ssh/sshd_config.d/hardening.conf: PasswordAuthentication no, PermitRootLogin prohibit-password
apt install unattended-upgrades && dpkg-reconfigure -plow unattended-upgrades
# Docker Engine and the Compose plugin: follow docs.docker.com for Ubuntu, then
systemctl enable --now docker
# 2 GB of swap: images are built on this server.
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >>/etc/fstab
```

Docker publishes ports past `ufw`. The production Compose file publishes only 80 and 443, so keep it that way.

## 3. First deployment

On your computer, send a tagged commit:

```bash
git tag v1.0.0
git archive --prefix=v1.0.0/ v1.0.0 | ssh root@SERVER 'mkdir -p /srv/rb/releases && tar -C /srv/rb/releases -xf -'
```

On the server:

```bash
cd /srv/rb/releases/v1.0.0
install -m 644 -D ops/journald.conf /etc/systemd/journald.conf.d/restaurant-booking.conf
systemctl restart systemd-journald
cp .env.prod.example /srv/rb/.env.prod && chmod 600 /srv/rb/.env.prod
nano /srv/rb/.env.prod          # fill in every value
alias rb='docker compose --env-file /srv/rb/.env.prod -f compose.prod.yaml'
rb up -d --build --wait
rb exec backup backup.sh        # the first backup: must end with "backup: OK"
```

Then:

1. Sign in as the bootstrap administrator and change nothing else until it works.
2. Remove `APP_BOOTSTRAP_ADMIN_EMAIL` and `APP_BOOTSTRAP_ADMIN_PASSWORD` from `.env.prod` and run `rb up -d`. Otherwise a deleted bootstrap account would be created again.
3. Upload one image and check that it shows.
4. In the monitoring service, check `https://DOMAIN/` and `https://DOMAIN/api/v1/cuisines` every minute, and expect the backup heartbeat once a day (allow 2 hours late). Put its addresses in `HEARTBEAT_URL` and `HEARTBEAT_FAIL_URL`.
5. Make the backup fail once (for example a wrong `BACKUP_S3_BUCKET`) and confirm the email arrives.
6. Restart the server and confirm that the site comes back by itself.
7. After a week without problems set `HSTS_MAX_AGE=31536000`.

## 4. Update

Send the new tag as in §3, then:

```bash
cd /srv/rb/releases/v1.1.0
rb exec backup backup.sh
rb up -d --build --wait
```

The API applies new database migrations when it starts. The site is down for a short time while containers are replaced; announce it first if it matters.

## 5. Rollback

```bash
cd /srv/rb/releases/v1.0.0 && rb up -d --build --wait
```

If the newer release ran a migration, restore the backup taken just before the update (§6). Data written since then is lost.

## 6. Backup and restore

A backup runs every night at 03:00 Cambodia time: database and images, encrypted, kept 30 days. Run one by hand with `rb exec backup backup.sh`.

Restore into a new or emptied database. On a new server do §2 and §3 up to filling `.env.prod` (same values, no bootstrap variables), then:

```bash
rb up -d --build --wait db      # only the database, so visitors cannot write yet
```

From your computer, so that the private key is never stored on the server:

```bash
ssh root@SERVER "cd /srv/rb/releases/TAG && docker compose --env-file /srv/rb/.env.prod -f compose.prod.yaml \
  run --rm -T -e AGE_IDENTITY_FILE=/tmp/key backup sh -c 'cat >/tmp/key && restore.sh'" <backup-key.txt
```

`restore.sh 20270101T200000Z` restores that backup instead of the latest. It refuses a database that is not empty.

**Before opening the site again:** delete again every account that was deleted after the backup was made (§7). Then `rb up -d --wait`.

**Restore drill, every 3 months:** restore the latest real backup on a laptop, not on the server, and note how long it took (target: under 4 hours). `ops/test/backup_test.sh` checks the scripts with made-up data.

## 7. Account deletion requests

1. Confirm that the request comes from the account holder.
2. In the admin area open the account and choose **Delete account**. It cannot be undone.
3. An owner can be deleted only when none of their restaurants is published or has upcoming reservations: suspend the restaurant and cancel its reservations first.
4. Write the account's ID and the date in your own list of deletions, kept away from the server. A restore needs it (§6).

Deleted data stays in backups for up to 30 days. When you write a reason (suspension, cancellation), put no names or contact details in it: reasons are kept in the audit log for 2 years.

## 8. Changing a secret

| Secret | How | Effect |
|---|---|---|
| `DB_PASSWORD` | `rb exec db psql -U restaurant_booking -c '\password'`, then edit `.env.prod`, `rb up -d` | Short restart |
| `APP_JWT_SECRET` | Edit, `rb up -d` | Access tokens stop working; browsers renew them by themselves |
| Bucket keys | Create the new key, edit, `rb up -d`, run a backup, delete the old key | None |
| Backup key pair | New pair, new `AGE_RECIPIENT`, `rb up -d` | Keep the old private key for 30 days |
| `APP_TELEGRAM_BOT_TOKEN` | In Telegram, @BotFather → `/revoke` for the bot, put the new token in `.env.prod`, `rb up -d` | Alerts queued during the restart are sent after it; linked chats stay linked |

### 8.1 Telegram booking alerts (SPEC-011)

Alerts are off while `APP_TELEGRAM_BOT_TOKEN` is empty. To turn them on:

1. In Telegram, open @BotFather and send `/newbot`. Choose a display name and a username ending in `bot`. BotFather answers with the token. Keep it like a password; never put it in Git, a ticket or a chat.
2. Optional, in BotFather: `/setdescription` and `/setuserpic`. Leave `/setprivacy` enabled: in groups the bot then sees only commands addressed to it.
3. Put `APP_TELEGRAM_BOT_TOKEN=<token>` and `APP_PUBLIC_WEB_URL=https://<your domain>` in `.env.prod`, then `rb up -d`. The API refuses to start if the token is set without a valid URL.
4. Check `rb logs --since 5m api | grep -i telegram`: it shows `Telegram alerts on for bot @<username>`. Owners now see **Telegram alerts** in their restaurant menu.
5. Send `/start` to the bot in a private chat. It answers with the platform's welcome picture, a welcome in English and Khmer and buttons that open the site inside Telegram (SPEC-012). Telegram fetches the picture from `APP_PUBLIC_WEB_URL/images/telegram-welcome.jpg`; if it cannot, the welcome comes as text. The welcome carries the bot menu under the message field (SPEC-013): book, restaurants, my reservations, cuisines, for owners, language, help. A person whose menu disappeared gets it back with `/start` or by sending any text. The buttons need an `https` address in `APP_PUBLIC_WEB_URL`; with `http` the welcome lists the addresses as text instead. Nothing is needed in BotFather for this. In Telegram Web (web.telegram.org) the in-Telegram panel stays empty because the site forbids framing (NFR-011); the "Open in browser" button works there.

A failed alert never affects a booking. Each alert is tried 5 times over about 31 minutes, then marked failed; the owner sees the last result on the alerts page, and the log has a `Telegram alert failed` line without guest details. Only one API instance polls Telegram at a time (a database lock). To turn alerts off, empty the token and `rb up -d`: queued alerts stay unsent and are deleted after 30 days.

## 9. When something is wrong

```bash
rb ps                                   # what is running and healthy
rb logs --since 1h api                  # or web, caddy, db, backup
journalctl --since "1 hour ago" -p err
df -h && docker system df               # a full disk stops the database
rb restart api
```

If someone may have broken in: take the site down (`rb stop caddy`), change every secret, check the audit log, restore to a new server, and tell the people affected.
