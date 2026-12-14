# Proposed Database Model (ERD)

> Status: Draft. Implemented schemas are specified in `docs/specs/SPEC-001-authentication-authorization.md` §4 (users, refresh tokens) and `docs/specs/SPEC-002-restaurant-management-discovery.md` §4 (restaurants, memberships, cuisines, hours, images, menus, audit events); those SPECs take precedence over this diagram. This is a conceptual model, not a migration or approved schema. Field types, constraints, deletion policy, and allocation model require SPEC-level design. Gaps found in the Phase 0 audit (E-1–E-6) and the exclusion-constraint proposal (A-2) are in `docs/PHASE-0-AUDIT.md` §3.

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
      uuid customer_id FK
      datetime starts_at_utc
      datetime ends_at_utc
      int party_size
      string status
      string customer_note
      datetime created_at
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
- `RESERVATION_ALLOCATIONS`: needed if a reservation occupies one or more physical tables. If capacity-pool booking is selected, revise this model before implementation.
- `MENUS` / `MENU_ITEMS`: informational display only in MVP; no ordering or payment.
- `REVIEWS`: optional post-MVP pending eligibility and moderation policy.
- `AUDIT_LOGS`: record sensitive operator/admin actions with actor, target, action, and timestamp.

## Decisions required before schema specification

1. Specific-table assignment vs capacity-pool availability.
2. Whether tables can be combined for larger parties.
3. Reservation duration, buffers, slot interval, and overlap semantics.
4. Restaurant owner can manage multiple locations?
5. Account deletion and retention policy.
6. Menu and review inclusion in MVP.
