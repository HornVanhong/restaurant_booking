# Verify Report: Phase 9 deployment preparation, SPEC-008 (2026-12-15)

> **Requirements covered:** FR-030, FR-031, FR-032, NFR-012, NFR-013, NFR-014, NFR-015; the D-017 edge proxy (NFR-004, BUG-001)
> **Commit / branch:** the Phase 9 commit on `main`, on top of `e512c1e`
> **Verified by:** Claude (Sonnet 5.5)

**Nothing was deployed.** Everything below ran on one laptop (Docker Desktop, macOS). No server, domain, bucket or monitoring service exists yet.

---

## 1. Commands Run

```text
cd apps/api && ./mvnw -B verify
cd apps/web && npm run lint && npm run typecheck && npm test
cd apps/web && npm run test:e2e          # on a new, empty database
./ops/test/edge_test.sh
./ops/test/backup_test.sh
./.github/scripts/security-scan.sh
docker run --rm -v "$PWD:/repo:ro" -w /repo rhysd/actionlint:latest -color=false
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
python3 -m unittest discover -s .codex/hooks -p "test_*.py"
python3 .claude/hooks/trace_check.py
```

| Check | Result |
|---|---|
| API unit / integration | 96 and 144 tests, 0 failures |
| Web lint, typecheck, unit | clean; 143 tests passed |
| Browser suite, empty database | 126 passed |
| Production stack scripts | `edge_test: all passed`, `backup_test: all passed` |
| Scans | npm audit 0; OSV-Scanner: no issues (540 npm, 147 Java packages); gitleaks: no leaks |
| actionlint | exit 0. The workflow itself has never run (CHORE-011) |

The first browser run used the local development database: 125 passed and TC-176 (cuisines) hit its 30 s timeout on mobile. That database holds 1,226 cuisines from earlier runs, all listed on one page. The test passed alone (about 20 s) and in the full run on an empty database. The page has no paging; see §4.

## 2. Results

| TC ID | Requirement | Result | Evidence |
|---|---|---|---|
| TC-195 | NFR-012 | Pass | `S3ImageStorageIT` |
| TC-196 | NFR-012 | Pass | `S3ImageStorageIT`: the storage answers 403 without credentials; the API serves the image |
| TC-197 | NFR-012 | Pass | `S3SettingsTest`: each missing setting is named; no key in the message |
| TC-198, TC-199 | FR-030 | Pass | `AccountDeletionIT` |
| TC-200 | FR-030 | Pass | `AccountDeletionIT`; `admin-users.spec.ts` |
| TC-201 | FR-030 | Pass | `AccountDeletionIT`, `AuthorizationMatrixIT` |
| TC-202 | FR-030 | Pass | `AccountDeletionIT`, five bookings racing a deletion |
| TC-203 | FR-030 | Pass | `admin-users.spec.ts`, desktop and mobile, `en` and `km`, axe |
| TC-204, TC-205, TC-206 | FR-031, FR-032 | Pass | `RetentionIT` |
| TC-207 | NFR-015 | Pass | `backup_test.sh`: files older than 30 days removed; journal setting read, not applied to a real system |
| TC-208 | NFR-014 | Pass | `backup_test.sh`: encrypted files; another key cannot read them |
| TC-209 | NFR-014 | Pass | `backup_test.sh`: database volume and images destroyed, then restored; rows and image match, sign-in works, 32 s (tiny dataset) |
| TC-210 | NFR-014 | Blocked | Success and failure calls reach a stand-in. The alert itself needs the monitoring service |
| TC-211 | NFR-013 | Blocked | `edge_test.sh`: api, web, Caddy and db restart after their process ends. Machine restart and outage alert need the server and monitor |
| TC-212 | NFR-004 | Pass | `edge_test.sh`: invented `X-Forwarded-For` values give `401 401 401 401 401 429 429`; a second client gets `401` |
| TC-213 | NFR-004 | Pass | `edge_test.sh`: only 80 and 443 published, redirect, HSTS, actuator and API docs not reachable |
| TC-214 | FR-030 | Pass | `MigrationIT` |

A separate check showed that jobs started by `crond` in the backup image receive the container's settings.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

No failing test case. To decide or to do before launch:

- **Admin statistics counted deleted accounts** as users. Resolved by CR-002 (§6).
- **The admin cuisine list has no paging.** Real data will have tens of cuisines, not a thousand; not treated as a defect.
- **Untested on real infrastructure:** TLS certificate issue for a domain, journald retention, the chosen storage provider, memory use on a 4 GB server (limits: API 1200 MB, database 1 GB, web 512 MB; the Phase 8 load test ran without them).
- **The server can delete its own backups** (it prunes them). The runbook asks for versioning or object lock at the backup provider.
- **Khmer strings** for account deletion are new and belong to the native-speaker review (CHORE-013).

## 5. Verdict

- [x] **Verified:** FR-030, FR-031, FR-032, NFR-012 (traceability). BUG-001 is fixed in the production stack.
- [ ] **Not verified:** NFR-013 (needs a month of operation), NFR-014 (TC-210), NFR-015 (journal retention not yet applied to a server)

The owner approved `Verified` for FR-030, FR-031, FR-032 and NFR-012 in the FRD (2026-12-15).

## 6. Follow-up: CR-002 (2026-12-15)

Deleted accounts are no longer counted in `GET /api/v1/admin/statistics` (FR-024).

| Command | Result |
|---|---|
| `./mvnw -B verify -Dit.test=AdminStatisticsIT` before the fix | TC-215 failed (`deletedAccountsAreNotCounted`) |
| `./mvnw -B verify` | 96 unit and 145 integration tests, 0 failures |
| `npm run lint`, `typecheck`, `test` | clean; 143 tests passed |
| `npm run test:e2e`, empty database | 126 passed |

TC-215: Pass. The production stack tests were not re-run: nothing under `ops/` or the Compose files changed.
