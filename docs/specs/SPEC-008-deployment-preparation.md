# SPEC-008: Deployment preparation (Phase 9)

> **Implements:** FR-030, FR-031, FR-032, NFR-012, NFR-013, NFR-014, NFR-015; the edge proxy of D-017 (NFR-004, BUG-001)
> **Author / role:** Claude (Sonnet 5.5) / architect
> **Status:** Approved (2026-12-14), with the §9.1 choices and CR-001. Nothing is deployed without a further explicit approval.
> **Last Updated:** 2026-12-14

---

## 1. Summary

Phase 9 makes the platform ready to run on one server: a production Compose stack behind Caddy, images in object storage, account deletion and data retention, off-server backups with a tested restore, monitoring and a runbook. It ends with everything tested locally. Deploying is a separate step that needs the owner's explicit approval.

What the code has today (checked 2026-12-14):

| Area | Finding |
|---|---|
| Deployment | `compose.yaml` is for development: ports on localhost, API docs on, no TLS, no proxy, no restart policy |
| Images | `ImageStorage` has a local-disk implementation only |
| Accounts | Statuses are `ACTIVE` and `SUSPENDED`. There is no deletion. `reactivate` accepts any account that is not active |
| Access tokens | Stay valid for 15 minutes after suspension; only admin routes recheck the account |
| Audit log | A database trigger refuses every update and delete. FR-028 says events cannot be changed or deleted |
| Scheduled jobs | None |
| Client address | Spoofable through the Next.js rewrite (BUG-001) |

## 2. Design

### 2.1 Production stack (D-017, D-018)

`compose.prod.yaml` stands alone; it does not extend the development file.

| Service | Published | Notes |
|---|---|---|
| `caddy` | 80, 443 | TLS certificates, redirect to HTTPS, HSTS. `/api/v1/*` goes to `api`, everything else to `web`. Sets `X-Forwarded-For` itself |
| `web` | none | Existing image |
| `api` | none | Existing image; `APP_API_DOCS_ENABLED=false`, `APP_AUTH_COOKIE_SECURE=true` |
| `db` | none | PostgreSQL 18 on a named volume |
| `backup` | none | Runs the nightly job (§2.5) |

- All services restart unless stopped, and the Docker service starts at boot.
- `/actuator/*` is not routed by Caddy.
- Image versions are pinned.
- Secrets live in `.env.prod` on the server, readable by the administrator only, generated there. `.env.prod.example` lists the names. Compose refuses to start when a required one is missing.
- The site address comes from `SITE_ADDRESS`. With `localhost`, Caddy uses its own certificate, so the whole stack is testable on a laptop.
- The bootstrap admin variables are removed after the first start; otherwise a deleted bootstrap account would be created again.

### 2.2 Image storage (NFR-012, D-008)

- `app.media.storage` is `local` (default, development and tests) or `s3`.
- `S3ImageStorage` uses the AWS SDK for Java with a configurable endpoint, region, bucket and keys. With `s3` and a missing setting, the API does not start.
- The bucket is private. Browsers never see it: images keep coming from `GET /api/v1/media/{key}`, with the same caching headers.
- Production starts with an empty bucket; there is nothing to move.

### 2.3 Account deletion (FR-030)

`POST /api/v1/admin/users/{id}/delete` (admin only) anonymises the account in one transaction. The row stays, because reservations and audit events point to it.

| Data | After deletion |
|---|---|
| Status | `DELETED`, which is final: no sign-in, reactivation or password link |
| Email | `deleted-<user id>@deleted.invalid`; the old address can register again |
| Display name | `Deleted user` |
| Phone | empty |
| Password hash | unusable |
| Refresh tokens, password reset tokens | removed |
| The customer's upcoming reservations | cancelled by the administrator (§9.1 #2) |
| Guest name, phone, notes, cancellation reason, idempotency key on all their reservations | `Deleted guest` or empty (§9.1 #3) |

- Refused: your own account; an account already deleted; an owner who belongs to a restaurant that is `APPROVED` or has upcoming confirmed reservations (`409`, naming the restaurants). To delete such an owner, an administrator first suspends the restaurant and cancels its reservations.
- An audit event `USER_DELETED` records who did it and the user ID, nothing else.
- Creating a booking and editing a profile lock the account row and require `ACTIVE`, so a token issued before the deletion cannot write personal data back.
- Admin UI: a "Delete account" button on the user page, with a confirmation that says it cannot be undone, in `en` and `km`.

### 2.4 Retention jobs (FR-031, FR-032)

One scheduled job in the API runs daily. It can run twice without harm and logs counts only.

- **Guest details:** reservations that ended more than 12 months ago get `Deleted guest`, and empty phone, notes, cancellation reason and idempotency key. Dates, party size, table and status stay, so statistics do not change.
- **Audit events:** events older than 2 years are deleted. The `V6` trigger allows a delete only for such events; updates stay refused. This needs the change to FR-028 in §9.1 #1.

### 2.5 Backups and restore (NFR-014, NFR-015)

- Nightly: a `pg_dump` of the database and a copy of the image bucket, encrypted with `age`, uploaded with `rclone` to storage outside the server (§9.1 #5).
- The server holds only the public key. The owner keeps the private key offline; without it no backup can be read.
- Backups older than 30 days are deleted.
- `ops/restore.sh` restores into an empty stack. The runbook has the steps and a quarterly restore drill.
- A restore brings back accounts deleted after that backup was made. The runbook requires repeating those deletions from the administrator's record of deletion requests before the site reopens.
- A failed backup sends an alert (§2.6).

### 2.6 Logs, monitoring and availability (NFR-013, NFR-015)

- Container logs go to the system journal, which keeps 30 days (`ops/journald.conf`). Caddy's access log holds client addresses and follows the same limit.
- An external service checks the site and `/api/v1/cuisines` every minute and emails on failure. The backup job reports each success to the same service, which alerts when a report is missing (§9.1 #9).
- The monthly uptime figure comes from that service. NFR-013 can only be verified after a month of real operation.

### 2.7 Runbook

`docs/ops/RUNBOOK.md`: server setup (firewall open on 22, 80 and 443 only; SSH keys only; automatic security updates), first deployment, update, rollback (previous images, plus a restore if a migration ran), backup and restore, account deletion requests, secret rotation, incident steps and the pre-launch gates (CHORE-011, CHORE-013, CHORE-014, legal review).

## 3. Interfaces

```http
POST /api/v1/admin/users/{id}/delete
204 No Content
404 not found · 409 INVALID_STATUS_TRANSITION (own account, already deleted, owner still in use)
```

`GET /api/v1/admin/users` accepts `status=DELETED`. New settings: `APP_MEDIA_STORAGE`, `APP_MEDIA_S3_ENDPOINT`, `_REGION`, `_BUCKET`, `_ACCESS_KEY`, `_SECRET_KEY`.

## 4. Data Changes

`V6__retention.sql`: add `DELETED` to `users_status_check`; replace the audit trigger so that only events older than 2 years can be deleted. No existing row changes.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|---|---|
| Deletion and booking at the same moment | One waits for the other; no personal data remains |
| Two administrators delete each other | Only one succeeds (the existing admin row locking) |
| Deleting an owner of a draft, rejected or suspended restaurant | Allowed; the restaurant stays, without an owner |
| Object storage unreachable | Upload fails with the standard error and nothing is saved; image reads fail; booking keeps working |
| Retention job interrupted | The next run finishes it |
| Server lost | New server, runbook, latest backup: at most 24 hours of data lost |
| Free text in audit reasons contains personal data | Stays until the 2-year removal; the admin screen already asks for a reason, and the runbook says to write no names or contacts |

## 6. Acceptance Criteria → Test Cases

| Criterion | TC | Type |
|---|---|---|
| NFR-012: images are stored, read and removed in object storage | TC-195 | integration |
| NFR-012: images are reachable only through the platform | TC-196 | integration |
| NFR-012: incomplete storage settings stop the start | TC-197 | integration |
| FR-030: deleting a customer removes personal data and access | TC-198, TC-199 | integration |
| FR-030: an owner still in use cannot be deleted | TC-200 | integration |
| FR-030: only an administrator, only once, never reversed | TC-201 | integration |
| FR-030: an old token cannot write personal data back | TC-202 | integration |
| FR-030: the administrator can do it on screen | TC-203 | e2e |
| FR-031: guest details are removed after 12 months | TC-204 | integration |
| FR-032: audit events are removed after 2 years, and only then | TC-205, TC-206 | integration |
| NFR-015: logs and backups are kept 30 days | TC-207 | integration |
| NFR-014: encrypted off-server backup | TC-208 | integration |
| NFR-014: restore within 4 hours | TC-209 | manual |
| NFR-014: a failed or missing backup is noticed | TC-210 | manual |
| NFR-013: outages are detected and services recover | TC-211 | manual |
| NFR-004: client address cannot be spoofed through the edge | TC-212 | integration |
| NFR-004: only the edge is exposed, over HTTPS | TC-213 | integration |
| FR-030: existing data survives `V6` | TC-214 | integration |

## 7. Security / Performance Notes

- Everything is tested with the production Compose file on a laptop, with a local S3-compatible container. No real server, bucket or domain is used in this phase.
- The server, database and images share one machine or provider. One server failure stops the site; 99.5% allows about 3.6 hours a month.
- Backups on the same provider account could be lost with it, hence §9.1 #5.
- Recommended server size: 2 vCPU and 4 GB. The Phase 8 load test passed on 2 CPUs and 4 GB shared with the load generator, on a different machine.

## 8. Files Expected to Change

- `compose.prod.yaml`, `ops/**`, `.env.prod.example` (new)
- `apps/api/src/main/**`: `media/`, `admin/`, `identity/`, `booking/`, `audit/`, a new retention job, `application.yaml`, `db/migration/V6__retention.sql`
- `apps/api/pom.xml` (AWS SDK S3; S3 test container), `apps/api/src/test/**`
- `apps/web/src/components/admin/**`, `src/lib/api/admin.ts`, message catalogs, `apps/web/e2e/**`
- `.github/workflows/ci.yml` (check the production Compose file), `docs/ops/RUNBOOK.md`, `docs/api/openapi.json`, `docs/architecture/**`, `docs/database/ERD.md`, `README.md`

## 9. Open Questions

### 9.1 Choices (approved by the owner as proposed, 2026-12-14)

The first item is change request CR-001.

| # | Choice | Proposal | Alternative |
|---|---|---|---|
| 1 | **FR-028** says audit events cannot be deleted, which contradicts 2-year retention | Amend to: "No user can change or delete events. The system removes events older than 2 years" | Keep events forever; drop FR-032 |
| 2 | A customer with upcoming reservations is deleted | Cancel them | Refuse until they are cancelled |
| 3 | Guest details on that customer's past reservations | Anonymise at once | Leave them until 12 months |
| 4 | Server and storage provider | DigitalOcean, Singapore (server and Spaces bucket). Not checked: current prices, plans and limits | Another provider; the design does not depend on it |
| 5 | Where backups go | A different provider from the server; you hold the decryption key offline | Same provider, separate bucket and keys |
| 6 | Backing up images | Nightly encrypted copy with the database | Bucket versioning only |
| 7 | How releases reach the server | Build on the server from a tagged commit | A container registry, once there is a GitHub remote |
| 8 | HSTS | 1 day at first, 1 year after a week without problems | 1 year from the start |
| 9 | Monitoring service | A hosted uptime and heartbeat checker with email alerts; you choose it and the address | A second small server of your own |

New tools: Caddy, AWS SDK for Java (S3), an S3-compatible test container (Adobe S3Mock), `age`, `rclone`.

### 9.2 As built (2026-12-15)

- **S3 test storage:** versitygw, not Adobe S3Mock, which accepts requests without credentials and so cannot show the bucket is private (TC-196).
- **Old access tokens (§2.3):** booking, profile changes and creating a restaurant require an active account. This also stops a *suspended* account at once, not after 15 minutes.
- **Deletion:** each cancelled reservation writes a `RESERVATION_CANCELLED` audit event; a deleted owner's memberships are removed. Admin statistics leave deleted accounts out of the user counts (CR-002, approved 2026-12-15, TC-215).
- **Stack:** memory limits on api, db and web; Compose images pinned to exact versions, the Dockerfiles' base images to a major version.
- **Backups:** `HEARTBEAT_FAIL_URL` is also called on failure. Old backups are removed only after a successful one.

### 9.3 Not in Phase 9

Deploying; self-service account deletion and data export; a privacy notice page; email; a staging server; CDN; removing expired sign-in tokens.
