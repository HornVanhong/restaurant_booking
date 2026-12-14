# REST API Planning Notes

> Status: Draft. Specified endpoints: SPEC-001 (auth, `/me`) and SPEC-002 (restaurants, menus, images, cuisines, audit); the full, current description of every endpoint is [`openapi.json`](openapi.json), generated from the code and checked by `OpenApiIT`. The running API also serves it at `/api/v1/docs` when `APP_API_DOCS_ENABLED=true`. The rest below is still planning. Endpoint names and payloads below are planning candidates only.
> Proposed conventions and the authentication design are in `docs/PHASE-0-AUDIT.md` (D-004, D-010).

## API conventions to decide

- Version prefix: proposed `/api/v1`.
- JSON request/response bodies.
- UUID resource identifiers.
- Pagination format and maximum page size to be specified.
- Consistent error envelope with stable machine-readable error code and field validation details.
- Authentication/session mechanism and CSRF policy to be approved in the security SPEC.
- Idempotency for reservation creation: optional `Idempotency-Key` header, scoped per customer (SPEC-003 §2.6).

## Candidate resource groups

| Group | Candidate operations | Access |
|---|---|---|
| `/auth` | register, login, logout, refresh/session, current user | Public/authenticated |
| `/restaurants` | list/search, detail | Public |
| `/me` | profile, own reservations | Customer |
| `/restaurants/{id}/availability` | query available slots | Public or authenticated; decide |
| `/restaurants/{id}/reservations` | create reservation | Customer |
| `/reservations/{id}` | detail/cancel | Owner customer or authorized staff |
| `/owner/restaurants/{id}` | profile, hours, exceptions, tables, settings | Assigned owner/staff |
| `/owner/restaurants/{id}/reservations` | list and manage reservations | Assigned owner/staff |
| `/admin/users`, `/admin/restaurants` | platform management | Platform admin |

## Reservation creation invariants

- The customer identity comes from the authenticated principal, not a trusted `customerId` in the body.
- The server revalidates availability in the booking transaction.
- The server calculates end time from approved reservation policy; clients must not choose arbitrary duration.
- The API returns a conflict when the requested capacity is no longer available.
- No payment or payment status is part of the initial reservation flow.

## Open API decisions

- Authentication approach: secure cookie session vs short-lived access token with refresh rotation.
- Guest booking vs mandatory customer account.
- Availability response granularity.
- Reservation state machine and status transition endpoints.
- Whether public restaurant detail includes menu and precise address.
- Rate limits and abuse controls.
