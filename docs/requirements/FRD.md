# Functional Requirements Document (FRD)

> **Project:** Restaurant Booking Platform
> **Owner:** To be assigned
> **Status:** Draft
> **Last Updated:** 2026-12-14

All requirements below are Draft. They must be reviewed and approved before technical specifications or implementation are treated as binding.

## 1. Functional Requirements

### FR-001: Customer registration and authentication
- **Links:** PRD-001
- **Description:** The system shall allow a customer to register and authenticate using the approved identity method.
- **Inputs / Outputs:** Registration fields and credentials; account result and authenticated session.
- **Business rules / validation:** Unique normalized email if email is selected as the login identifier; password policy to be finalized; responses must not disclose whether an unrelated account exists where that would enable account enumeration.
- **Errors:** Invalid fields, duplicate account, invalid credentials, disabled account, rate limit.
- **Acceptance criteria:** Given valid registration data, when a customer submits it, then an account is created once. Given invalid credentials, when login is attempted, then access is denied without revealing sensitive account details.
- **Priority:** Must
- **Status:** Draft

### FR-002: Customer profile management
- **Links:** PRD-001
- **Description:** The system shall allow an authenticated customer to view and update permitted profile fields.
- **Inputs / Outputs:** Profile fields; updated profile.
- **Business rules / validation:** A customer may update only their own profile; privileged fields such as role and account status are not customer-editable.
- **Errors:** Unauthenticated request, invalid fields, forbidden field update.
- **Acceptance criteria:** Given customer A is authenticated, when A requests customer B's profile update, then the system denies the request.
- **Priority:** Must
- **Status:** Draft

### FR-003: Public restaurant discovery
- **Links:** PRD-002
- **Description:** The system shall return published and active restaurants in a paginated result set.
- **Inputs / Outputs:** Page, page size, sort, and agreed filters; restaurant summaries and pagination metadata.
- **Business rules / validation:** Unpublished or suspended restaurants are excluded from public results; maximum page size is bounded.
- **Errors:** Invalid pagination or filter values.
- **Acceptance criteria:** Given a suspended restaurant, when a customer browses public listings, then that restaurant is not returned.
- **Priority:** Must
- **Status:** Draft

### FR-004: Restaurant search and filters
- **Links:** PRD-002
- **Description:** The system shall support searching and filtering restaurants using owner-approved fields.
- **Inputs / Outputs:** Search term and selected filters; matching restaurant summaries.
- **Business rules / validation:** Supported fields and matching semantics must be documented; results must remain within public visibility rules.
- **Errors:** Unsupported filter or malformed query.
- **Acceptance criteria:** Given restaurants with known attributes, when a customer applies a supported filter, then only matching public restaurants are returned.
- **Priority:** Must
- **Status:** Draft

### FR-005: Restaurant public details
- **Links:** PRD-003
- **Description:** The system shall provide public details for a published restaurant.
- **Inputs / Outputs:** Restaurant identifier/slug; public profile, opening hours, location, images, and optional menu data.
- **Business rules / validation:** Private owner data and internal notes are never returned.
- **Errors:** Unknown or non-public restaurant.
- **Acceptance criteria:** Given a non-public restaurant, when a public customer requests its details, then the system returns a not-found or non-disclosing response.
- **Priority:** Should
- **Status:** Draft

### FR-006: Restaurant owner access isolation
- **Links:** PRD-006, PRD-007
- **Description:** The system shall authorize restaurant-owner and staff operations against explicit restaurant assignments.
- **Inputs / Outputs:** Authenticated principal and requested restaurant resource; permitted result or denial.
- **Business rules / validation:** Tenant scope is resolved server-side; client-supplied restaurant IDs do not grant access.
- **Errors:** Unauthenticated, forbidden, or unknown resource.
- **Acceptance criteria:** Given owner A is not assigned to restaurant B, when A requests B's private data or modifies it, then the system denies the request and makes no change.
- **Priority:** Must
- **Status:** Draft

### FR-007: Restaurant profile management
- **Links:** PRD-006
- **Description:** The system shall allow an authorized owner to create or update permitted profile fields for an assigned restaurant.
- **Inputs / Outputs:** Restaurant profile fields; persisted profile.
- **Business rules / validation:** Required fields, publication state, and ownership workflow must be defined; public-facing changes are validated.
- **Errors:** Validation failure, forbidden access, conflicting slug.
- **Acceptance criteria:** Given an authorized owner, when valid profile changes are saved, then the public profile reflects the approved fields.
- **Priority:** Must
- **Status:** Draft

### FR-008: Opening hours and reservation rules
- **Links:** PRD-006
- **Description:** The system shall allow authorized restaurant staff to configure opening hours and booking rules.
- **Inputs / Outputs:** Weekly hours, exceptions, booking horizon, slot interval, duration, party-size limits, and time zone (final fields TBD); saved configuration.
- **Business rules / validation:** Hours are interpreted in the restaurant's configured IANA time zone; overnight and holiday rules require explicit specification.
- **Errors:** Invalid time ranges, unsupported time zone, conflicting configuration.
- **Acceptance criteria:** Given a restaurant's configured local hours, when availability is requested for a date, then the system evaluates those hours in the restaurant's time zone.
- **Priority:** Must
- **Status:** Draft

### FR-009: Table inventory management
- **Links:** PRD-006
- **Description:** The system shall allow authorized staff to create, update, deactivate, and view dining-table inventory.
- **Inputs / Outputs:** Table label, capacity, area, and active state; saved table records.
- **Business rules / validation:** Capacity must be positive; a table referenced by historical reservations must not be hard-deleted.
- **Errors:** Invalid capacity, duplicate table label within restaurant, forbidden access.
- **Acceptance criteria:** Given a table with historical reservations, when staff deactivate it, then historical reservation records remain intact.
- **Priority:** Must
- **Status:** Draft

### FR-010: Availability lookup
- **Links:** PRD-004
- **Description:** The system shall calculate available reservation options for a restaurant, date, and party size.
- **Inputs / Outputs:** Restaurant, local date, party size, optional preferred time; available slots or suitable capacity options.
- **Business rules / validation:** Consider opening hours, exceptions, booking rules, active tables/capacity, reservation duration, and non-cancelled reservations; exact allocation algorithm is pending approval.
- **Errors:** Invalid date, party size outside configured limits, restaurant not bookable.
- **Acceptance criteria:** Given a slot whose eligible capacity is fully reserved, when availability is queried, then that slot is not returned as available.
- **Priority:** Must
- **Status:** Draft

### FR-011: Reservation creation
- **Links:** PRD-005
- **Description:** The system shall create a reservation only after revalidating availability within a concurrency-safe operation.
- **Inputs / Outputs:** Restaurant, date/time, party size, customer, and optional notes; reservation reference and status.
- **Business rules / validation:** The authenticated customer is the reservation owner; server validates all fields; overlapping capacity cannot be allocated twice; no payment is required.
- **Errors:** Slot no longer available, invalid party size, restaurant closed, policy violation, duplicate/replayed request.
- **Acceptance criteria:** Given two simultaneous requests for the last available capacity, when both attempt confirmation, then at most one succeeds.
- **Priority:** Must
- **Status:** Draft

### FR-012: Customer reservation history and detail
- **Links:** PRD-005
- **Description:** The system shall allow a customer to view their own reservations and reservation details.
- **Inputs / Outputs:** Authenticated customer and pagination/filter options; reservation summaries/details.
- **Business rules / validation:** Customers may access only reservations they own.
- **Errors:** Unauthenticated, forbidden, invalid pagination.
- **Acceptance criteria:** Given customer A and customer B have separate reservations, when A requests B's reservation, then access is denied.
- **Priority:** Must
- **Status:** Draft

### FR-013: Reservation cancellation
- **Links:** PRD-005
- **Description:** The system shall allow an authorized customer or restaurant staff member to cancel a reservation according to the approved policy.
- **Inputs / Outputs:** Reservation identifier and cancellation request; updated status and timestamp.
- **Business rules / validation:** Actor permissions and cancellation cutoff are enforced; cancellation is idempotent or returns a documented conflict for already-final states.
- **Errors:** Forbidden, unknown reservation, cancellation window passed, invalid state transition.
- **Acceptance criteria:** Given a reservation outside the permitted cancellation window, when the customer requests cancellation, then the system follows the configured policy and returns a clear result.
- **Priority:** Must
- **Status:** Draft

### FR-014: Restaurant reservation operations
- **Links:** PRD-007
- **Description:** The system shall allow authorized restaurant staff to list reservations for their restaurant and perform permitted status transitions.
- **Inputs / Outputs:** Restaurant scope, date range, filters, reservation action; reservation list or updated status.
- **Business rules / validation:** Server enforces restaurant assignment and allowed state transitions; actions are attributable to an actor.
- **Errors:** Forbidden, invalid transition, invalid date range.
- **Acceptance criteria:** Given staff assigned to restaurant A, when they list reservations, then reservations for restaurant B are not included.
- **Priority:** Must
- **Status:** Draft

### FR-015: Platform administration
- **Links:** PRD-008
- **Description:** The system shall provide authorized platform administrators with user and restaurant management operations.
- **Inputs / Outputs:** Admin action and target resource; result and audit event.
- **Business rules / validation:** Admin privileges are separate from restaurant-owner permissions; sensitive administrative actions are logged.
- **Errors:** Forbidden, invalid action, invalid state transition.
- **Acceptance criteria:** Given a non-admin owner, when the owner calls an admin-only endpoint, then the system denies the request.
- **Priority:** Must
- **Status:** Draft

### FR-016: Reservation event notifications
- **Links:** PRD-009
- **Description:** If notifications are included in MVP, the system shall enqueue notifications for approved reservation events.
- **Inputs / Outputs:** Reservation event; notification delivery attempt and status.
- **Business rules / validation:** Notification failure must not roll back a successfully committed reservation; provider choice and retry policy are TBD.
- **Errors:** Provider timeout, rejected address, retry exhaustion.
- **Acceptance criteria:** Given a reservation is committed, when notification delivery fails, then the reservation remains committed and the failure is observable.
- **Priority:** Could
- **Status:** Draft

### FR-017: Customer reviews
- **Links:** PRD-010
- **Description:** If reviews are included, the system shall accept reviews only under the approved eligibility and moderation rules.
- **Inputs / Outputs:** Reservation reference, rating, text; review record or moderation state.
- **Business rules / validation:** One review per eligible completed reservation unless the owner approves another policy; moderation rules TBD.
- **Errors:** Ineligible reservation, duplicate review, invalid rating/content.
- **Acceptance criteria:** Given a customer has no eligible completed reservation at a restaurant, when they submit a review, then the system rejects it.
- **Priority:** Could
- **Status:** Draft

## 2. Non-Functional Requirements

### NFR-001: Tenant data isolation
- **Links:** PRD-006, PRD-007, PRD-008
- **Category:** Security
- **Requirement:** All private restaurant and reservation operations shall enforce authorization on the server using the authenticated principal and explicit assignments.
- **How verified:** Automated positive and negative authorization tests across customer, owner, staff, and admin roles.
- **Status:** Draft

### NFR-002: Reservation consistency
- **Links:** PRD-004, PRD-005
- **Category:** Reliability / Data integrity
- **Requirement:** Concurrent booking attempts shall not create overlapping allocations beyond the configured table/capacity rules.
- **How verified:** Integration tests with concurrent transactions against the production database engine (PostgreSQL).
- **Status:** Draft

### NFR-003: Time-zone correctness
- **Links:** PRD-004, PRD-005, PRD-006
- **Category:** Correctness
- **Requirement:** Reservation instants shall be persisted consistently and interpreted using each restaurant's configured IANA time zone.
- **How verified:** Tests for local date boundaries, UTC conversion, overnight hours, and daylight-saving transitions where applicable.
- **Status:** Draft

### NFR-004: Password and session security
- **Links:** PRD-001
- **Category:** Security
- **Requirement:** Passwords shall be stored using a modern adaptive password hash; authenticated sessions shall use a documented secure token/session design with appropriate expiry, revocation, and CSRF protections where applicable.
- **How verified:** Security configuration review and authentication/session integration tests.
- **Status:** Draft

### NFR-005: API input validation and error handling
- **Links:** PRD-001, PRD-002, PRD-005, PRD-006, PRD-007, PRD-008
- **Category:** Security / Reliability
- **Requirement:** API inputs shall be validated at trust boundaries and errors shall not expose stack traces, secrets, or private records.
- **How verified:** Validation tests and error-response inspection.
- **Status:** Draft

### NFR-006: Accessibility
- **Links:** PRD-002, PRD-003, PRD-004, PRD-005
- **Category:** Accessibility
- **Requirement:** Customer-facing reservation journeys shall support keyboard operation, visible focus, semantic labels, and accessible form errors. Target conformance level is to be confirmed.
- **How verified:** Automated accessibility checks plus manual keyboard and screen-reader review.
- **Status:** Draft

### NFR-007: Performance targets
- **Links:** PRD-002, PRD-004, PRD-005
- **Category:** Performance
- **Requirement:** The project owner shall approve measurable p95 latency and expected concurrent-user targets before release; no numeric target is approved yet.
- **How verified:** Repeatable load tests against a documented environment and dataset.
- **Status:** Draft

### NFR-008: Auditability
- **Links:** PRD-006, PRD-007, PRD-008
- **Category:** Auditability
- **Requirement:** Sensitive administrative and restaurant-operator changes shall record actor, action, target, and timestamp without logging credentials or unnecessary personal data.
- **How verified:** Integration tests and audit-log review.
- **Status:** Draft

## 3. Data Requirements

Proposed entities are documented in `docs/database/ERD.md`. Personal data includes account identifiers and customer contact details. Access must be role- and assignment-scoped. Retention and deletion rules require a launch-jurisdiction decision. Reservation records should preserve historical references; use status changes/soft deletion where required rather than destructive deletion.

## 4. Integrations

- Email provider: TBD; optional for MVP until selected.
- Image/object storage: TBD.
- Maps/geocoding: TBD; can be deferred.
- No payment integration in initial release.

## 5. Open Questions / Change Requests

- [ ] FR-Q-001: Confirm authentication identifier and whether guest booking is supported.
- [ ] FR-Q-002: Confirm table allocation algorithm (specific table assignment, table combinations, or capacity pools).
- [ ] FR-Q-003: Confirm reservation duration, slot interval, buffer, booking horizon, and max party size.
- [ ] FR-Q-004: Confirm reservation state machine and allowed actor transitions.
- [ ] FR-Q-005: Confirm cancellation and no-show policy.
- [ ] FR-Q-006: Confirm exact restaurant owner/staff/admin permission matrix.
- [ ] FR-Q-007: Confirm notification provider and MVP inclusion.
- [ ] FR-Q-008: Confirm numeric performance and availability objectives.
- [ ] FR-Q-009: Confirm data retention, account deletion, and privacy obligations.

## 6. Change Log

| Date | ID | Change | Approved by |
|---|---|---|---|
| 2026-12-14 | FR-BASE | Initial functional and non-functional requirements draft | Pending |
