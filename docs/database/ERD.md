# Proposed Database Model (ERD)

> Status: Draft. Implemented schemas are specified in `docs/specs/SPEC-001-authentication-authorization.md` §4 (users, refresh tokens) and `docs/specs/SPEC-002-restaurant-management-discovery.md` §4 (restaurants, memberships, cuisines, hours, images, menus, audit events) and `docs/specs/SPEC-003-tables-availability-reservations.md` §4 (booking settings on `restaurants`, `dining_tables`, `reservations`; migration `V4__reservations.sql`) and `docs/specs/SPEC-006-admin-dashboard.md` §4 (password reset tokens; `V5__admin.sql`); `V6__retention.sql` (SPEC-008 §4) adds the account status `DELETED` and lets audit events older than 2 years be deleted; `V7__owner_bookings.sql` (SPEC-010 §4) makes `reservations.customer_user_id` optional and adds `source` (`ONLINE`, `PHONE`, `WALK_IN`) and `created_by_user_id` for bookings the owner enters (FR-034); `V8__telegram_alerts.sql` (SPEC-011 §4) adds `telegram_chats`, `telegram_link_codes`, `notifications` (the alert outbox) and `telegram_poll_state` (FR-016, FR-035); those SPECs take precedence over this diagram. This is a conceptual model, not a migration or approved schema. Field types, constraints, deletion policy, and allocation model require SPEC-level design. Gaps found in the Phase 0 audit (E-1–E-6) and the exclusion-constraint proposal (A-2) are in `docs/PHASE-0-AUDIT.md` §3.

```mermaid
erDiagram
    USERS ||--o{ RESTAURANT_MEMBERSHIPS : has
    RESTAURANTS ||--o{ RESTAURANT_MEMBERSHIPS : assigns
    RESTAURANTS ||--o{ RESTAURANT_IMAGES : displays
    RESTAURANTS ||--o{ OPENING_HOURS : defines
    RESTAURANTS ||--o{ OPENING_HOUR_EXCEPTIONS : overrides
    RESTAURANTS ||--o{ DINING_TABLES : contains
    RESTAURANTS ||--o{ MENUS : offers
    MENUS ||--o{ MENU_ITEMS : contains
    USERS ||--o{ RESERVATIONS : places
    RESTAURANTS ||--o{ RESERVATIONS : receives
    RESERVATIONS ||--o{ RESERVATION_ALLOCATIONS : uses
    DINING_TABLES ||--o{ RESERVATION_ALLOCATIONS : allocated
    RESERVATIONS ||--o| REVIEWS : may_have
    USERS ||--o{ AUDIT_LOGS : performs
    RESTAURANTS ||--o{ TELEGRAM_CHATS : alerts
    TELEGRAM_CHATS ||--o{ NOTIFICATIONS : receives
    RESERVATIONS ||--o{ NOTIFICATIONS : about

    USERS {
      uuid id PK
      string email UK
      string password_hash
      string display_name
      string account_status
      datetime created_at
    }
    RESTAURANTS {
      uuid id PK
      string slug UK
      string name
      string publication_status
      string timezone
      string address
      datetime created_at
    }
    RESTAURANT_MEMBERSHIPS {
      uuid id PK
      uuid user_id FK
      uuid restaurant_id FK
      string role
      string status
    }
    DINING_TABLES {
      uuid id PK
      uuid restaurant_id FK
      string label
      int capacity
      boolean active
    }
    RESERVATIONS {
      uuid id PK
      uuid restaurant_id FK
      uuid customer_id FK "null for owner-entered bookings"
      string source "ONLINE PHONE WALK_IN"
      uuid created_by_user_id FK "owner who entered it"
      datetime starts_at_utc
      datetime ends_at_utc
      int party_size
      string status
      string customer_note
      datetime created_at
    }
    TELEGRAM_CHATS {
      uuid id PK
      uuid restaurant_id FK
      bigint chat_id "unique per restaurant"
      string chat_type "private group supergroup"
      string locale "en km"
      string last_result "SENT FAILED"
    }
    NOTIFICATIONS {
      uuid id PK
      uuid telegram_chat_id FK
      uuid reservation_id FK
      string event
      string status "PENDING SENDING SENT FAILED"
      int attempts
      datetime next_attempt_at
    }
    RESERVATION_ALLOCATIONS {
      uuid id PK
      uuid reservation_id FK
      uuid dining_table_id FK
    }
```

## Entity notes

- `USERS`: customer, restaurant operator/staff, and platform administrator identities. Global platform roles may be separate from restaurant-scoped membership roles.
- `RESTAURANT_MEMBERSHIPS`: grants a user explicit access to a restaurant. Enforce uniqueness and active membership rules.
- `RESTAURANTS`: store an IANA time-zone identifier; do not infer it from server location.
- `OPENING_HOURS` and `OPENING_HOUR_EXCEPTIONS`: represent recurring local hours and date-specific overrides. Overnight intervals need an explicit rule.
- `DINING_TABLES`: physical inventory if specific table assignment is selected.
- `RESERVATIONS`: store absolute start/end instants consistently; local display is derived using restaurant time zone. Preserve status history or audit events.
- `RESERVATION_ALLOCATIONS`: not adopted. Under D-001 a reservation occupies exactly one table, so `reservations.table_id` holds it directly, and the exclusion constraint `reservations_no_overlap` (SPEC-003 §4) prevents overlap per table.
- `MENUS` / `MENU_ITEMS`: informational display only in MVP; no ordering or payment.
- `REVIEWS`: optional post-MVP pending eligibility and moderation policy.
- `TELEGRAM_CHATS` / `NOTIFICATIONS`: chats linked with a one-time code (`telegram_link_codes`, hash only), and alerts written in the booking's transaction and sent afterwards (SPEC-011). Notifications are deleted after 30 days.
- `AUDIT_LOGS`: record sensitive operator/admin actions with actor, target, action, and timestamp.

## Decisions required before schema specification

1. Specific-table assignment vs capacity-pool availability. *Resolved: one table assigned by the server (D-001, SPEC-003).*
2. Whether tables can be combined for larger parties. *Resolved: not in the initial release (D-001).*
3. Reservation duration, buffers, slot interval, and overlap semantics. *Resolved: per-restaurant booking settings, half-open `[starts_at, blocked_until)` ranges (SPEC-003 §2.2, §2.5).*
4. Restaurant owner can manage multiple locations?
5. Account deletion and retention policy.
6. Menu and review inclusion in MVP.
