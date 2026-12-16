# Functional Requirements Document (FRD)

> **Project:** Restaurant Booking Platform
> **Owner:** Project owner
> **Status:** Approved (2026-12-14); FR-001..FR-015, FR-018..FR-032, NFR-001..NFR-005, NFR-007..NFR-012 Verified; NFR-006, NFR-013..NFR-015 Approved; post-MVP FR-033, FR-034 and NFR-016 Verified (2026-12-16); FR-016 and FR-035 Approved (2026-12-16; manual TC-257 pending, CHORE-042), FR-037 and FR-038 Approved (2026-12-16), FR-017 and FR-036 Draft
> **Last Updated:** 2026-12-16

MVP requirements below were approved by the project owner on 2026-12-14. Post-MVP FR-016, FR-033, FR-034, FR-035 and NFR-016 were approved on 2026-12-16; FR-017 and FR-036 remain Draft. An approved requirement is ready for coding only after its SPEC and TC exist (`REQUIREMENT_RULES.md` §6).

## 1. Functional Requirements

### FR-001: Customer registration and authentication
- **Links:** PRD-001
- **Description:** The system shall allow a customer to register and authenticate using the approved identity method.
- **Inputs / Outputs:** Registration fields and credentials; account result and authenticated session.
- **Business rules / validation:** Unique normalized email if email is selected as the login identifier; password policy to be finalized; responses must not disclose whether an unrelated account exists where that would enable account enumeration.
- **Errors:** Invalid fields, duplicate account, invalid credentials, disabled account, rate limit.
- **Acceptance criteria:** Given valid registration data, when a customer submits it, then an account is created once. Given invalid credentials, when login is attempted, then access is denied without revealing sensitive account details.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-001)

### FR-002: Customer profile management
- **Links:** PRD-001
- **Description:** The system shall allow an authenticated customer to view and update permitted profile fields.
- **Inputs / Outputs:** Profile fields; updated profile.
- **Business rules / validation:** A customer may update only their own profile; privileged fields such as role and account status are not customer-editable.
- **Errors:** Unauthenticated request, invalid fields, forbidden field update.
- **Acceptance criteria:** Given customer A is authenticated, when A requests customer B's profile update, then the system denies the request.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-001)

### FR-003: Public restaurant discovery
- **Links:** PRD-002
- **Description:** The system shall return published and active restaurants in a paginated result set.
- **Inputs / Outputs:** Page, page size, sort, and agreed filters; restaurant summaries and pagination metadata.
- **Business rules / validation:** Unpublished or suspended restaurants are excluded from public results; maximum page size is bounded.
- **Errors:** Invalid pagination or filter values.
- **Acceptance criteria:** Given a suspended restaurant, when a customer browses public listings, then that restaurant is not returned.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002)

### FR-004: Restaurant search and filters
- **Links:** PRD-002
- **Description:** The system shall support searching and filtering restaurants using owner-approved fields.
- **Inputs / Outputs:** Search term and selected filters; matching restaurant summaries.
- **Business rules / validation:** Supported fields and matching semantics must be documented; results must remain within public visibility rules.
- **Errors:** Unsupported filter or malformed query.
- **Acceptance criteria:** Given restaurants with known attributes, when a customer applies a supported filter, then only matching public restaurants are returned.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002, SPEC-003)

### FR-005: Restaurant public details
- **Links:** PRD-003
- **Description:** The system shall provide public details for a published restaurant.
- **Inputs / Outputs:** Restaurant identifier/slug; public profile, opening hours, location, images, and optional menu data.
- **Business rules / validation:** Private owner data and internal notes are never returned.
- **Errors:** Unknown or non-public restaurant.
- **Acceptance criteria:** Given a non-public restaurant, when a public customer requests its details, then the system returns a not-found or non-disclosing response.
- **Priority:** Should
- **Status:** Verified (2026-12-14, SPEC-002)

### FR-006: Restaurant owner access isolation
- **Links:** PRD-006, PRD-007
- **Description:** The system shall authorize restaurant-owner and staff operations against explicit restaurant assignments.
- **Inputs / Outputs:** Authenticated principal and requested restaurant resource; permitted result or denial.
- **Business rules / validation:** Tenant scope is resolved server-side; client-supplied restaurant IDs do not grant access.
- **Errors:** Unauthenticated, forbidden, or unknown resource.
- **Acceptance criteria:** Given owner A is not assigned to restaurant B, when A requests B's private data or modifies it, then the system denies the request and makes no change.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002, SPEC-003)

### FR-007: Restaurant profile management
- **Links:** PRD-006
- **Description:** The system shall allow an authorized owner to create or update permitted profile fields for an assigned restaurant.
- **Inputs / Outputs:** Restaurant profile fields; persisted profile.
- **Business rules / validation:** Required fields, publication state, and ownership workflow must be defined; public-facing changes are validated.
- **Errors:** Validation failure, forbidden access, conflicting slug.
- **Acceptance criteria:** Given an authorized owner, when valid profile changes are saved, then the public profile reflects the approved fields.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002)

### FR-008: Opening hours and reservation rules
- **Links:** PRD-006
- **Description:** The system shall allow authorized restaurant staff to configure opening hours and booking rules.
- **Inputs / Outputs:** Weekly hours, exceptions, booking horizon, slot interval, duration, party-size limits, and time zone (final fields TBD); saved configuration.
- **Business rules / validation:** Hours are interpreted in the restaurant's configured IANA time zone; overnight and holiday rules require explicit specification.
- **Errors:** Invalid time ranges, unsupported time zone, conflicting configuration.
- **Acceptance criteria:** Given a restaurant's configured local hours, when availability is requested for a date, then the system evaluates those hours in the restaurant's time zone.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002, SPEC-003)

### FR-009: Table inventory management
- **Links:** PRD-006
- **Description:** The system shall allow authorized staff to create, update, deactivate, and view dining-table inventory.
- **Inputs / Outputs:** Table label, capacity, area, and active state; saved table records.
- **Business rules / validation:** Capacity must be positive; a table referenced by historical reservations must not be hard-deleted.
- **Errors:** Invalid capacity, duplicate table label within restaurant, forbidden access.
- **Acceptance criteria:** Given a table with historical reservations, when staff deactivate it, then historical reservation records remain intact.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-003)

### FR-010: Availability lookup
- **Links:** PRD-004
- **Description:** The system shall calculate available reservation options for a restaurant, date, and party size.
- **Inputs / Outputs:** Restaurant, local date, party size, optional preferred time; available slots or suitable capacity options.
- **Business rules / validation:** Consider opening hours, exceptions, booking rules, active tables/capacity, reservation duration, and non-cancelled reservations; exact allocation algorithm is pending approval.
- **Errors:** Invalid date, party size outside configured limits, restaurant not bookable.
- **Acceptance criteria:** Given a slot whose eligible capacity is fully reserved, when availability is queried, then that slot is not returned as available.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-003)

### FR-011: Reservation creation
- **Links:** PRD-005
- **Description:** The system shall create a reservation only after revalidating availability within a concurrency-safe operation.
- **Inputs / Outputs:** Restaurant, date/time, party size, customer, and optional notes; reservation reference and status.
- **Business rules / validation:** The authenticated customer is the reservation owner; server validates all fields; overlapping capacity cannot be allocated twice; no payment is required.
- **Errors:** Slot no longer available, invalid party size, restaurant closed, policy violation, duplicate/replayed request.
- **Acceptance criteria:** Given two simultaneous requests for the last available capacity, when both attempt confirmation, then at most one succeeds.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-003)

### FR-012: Customer reservation history and detail
- **Links:** PRD-005
- **Description:** The system shall allow a customer to view their own reservations and reservation details.
- **Inputs / Outputs:** Authenticated customer and pagination/filter options; reservation summaries/details.
- **Business rules / validation:** Customers may access only reservations they own.
- **Errors:** Unauthenticated, forbidden, invalid pagination.
- **Acceptance criteria:** Given customer A and customer B have separate reservations, when A requests B's reservation, then access is denied.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-003)

### FR-013: Reservation cancellation
- **Links:** PRD-005
- **Description:** The system shall allow an authorized customer or restaurant staff member to cancel a reservation according to the approved policy.
- **Inputs / Outputs:** Reservation identifier and cancellation request; updated status and timestamp.
- **Business rules / validation:** Actor permissions and cancellation cutoff are enforced; cancellation is idempotent or returns a documented conflict for already-final states.
- **Errors:** Forbidden, unknown reservation, cancellation window passed, invalid state transition.
- **Acceptance criteria:** Given a reservation outside the permitted cancellation window, when the customer requests cancellation, then the system follows the configured policy and returns a clear result.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-003)

### FR-014: Restaurant reservation operations
- **Links:** PRD-007
- **Description:** The system shall allow authorized restaurant staff to list reservations for their restaurant and perform permitted status transitions.
- **Inputs / Outputs:** Restaurant scope, date range, filters, reservation action; reservation list or updated status.
- **Business rules / validation:** Server enforces restaurant assignment and allowed state transitions; actions are attributable to an actor.
- **Errors:** Forbidden, invalid transition, invalid date range.
- **Acceptance criteria:** Given staff assigned to restaurant A, when they list reservations, then reservations for restaurant B are not included.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-003)

### FR-015: Platform administration
- **Links:** PRD-008
- **Description:** The system shall provide authorized platform administrators with user and restaurant management operations.
- **Inputs / Outputs:** Admin action and target resource; result and audit event.
- **Business rules / validation:** Admin privileges are separate from restaurant-owner permissions; sensitive administrative actions are logged.
- **Errors:** Forbidden, invalid action, invalid state transition.
- **Acceptance criteria:** Given a non-admin owner, when the owner calls an admin-only endpoint, then the system denies the request.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-006)

### FR-016: Owner booking alerts
- **Links:** PRD-009
- **Description:** The system shall send an alert to every Telegram chat linked to a restaurant (FR-035) when a reservation at that restaurant is created online or cancelled by the customer or an administrator.
- **Inputs / Outputs:** Reservation event; one message per linked chat; a delivery status per message.
- **Business rules / validation:** No alert for the owner's own actions (cancel, complete, no-show, owner-entered bookings) and no reminders (FR-Q-015). An alert contains the restaurant name, local date and time, party size, booking reference, the guest's first name and a link to the reservation in the owner dashboard; never the guest's phone or notes; it is written in the language of the owner who linked the chat (FR-Q-016). Delivery happens only after the reservation change is committed, and a failed delivery never undoes it (NFR-016). Reworded 2026-12-16 while Draft (CR-005); the earlier text asked only for "notifications for approved reservation events" with the provider TBD.
- **Errors:** Telegram unreachable, chat deleted or bot removed from the chat, retries exhausted.
- **Acceptance criteria:** Given a restaurant with one linked chat, when a customer books online, then the chat receives one alert with the start time in the restaurant's time zone, the party size and the booking reference. Given Telegram does not respond, when a customer books online, then the reservation stays `CONFIRMED` and the failed delivery is recorded.
- **Priority:** Should (raised from Could, 2026-12-16)
- **Status:** Approved (2026-12-16)

### FR-017: Customer reviews
- **Links:** PRD-010
- **Description:** If reviews are included, the system shall accept reviews only under the approved eligibility and moderation rules.
- **Inputs / Outputs:** Reservation reference, rating, text; review record or moderation state.
- **Business rules / validation:** One review per eligible completed reservation unless the owner approves another policy; moderation rules TBD.
- **Errors:** Ineligible reservation, duplicate review, invalid rating/content.
- **Acceptance criteria:** Given a customer has no eligible completed reservation at a restaurant, when they submit a review, then the system rejects it.
- **Priority:** Could
- **Status:** Draft

### FR-018: Menu management
- **Links:** PRD-011
- **Description:** The system shall allow an authorized owner to create, update, reorder, hide, and delete menu sections and menu items for an assigned restaurant.
- **Inputs / Outputs:** Section name, item name, description, price amount, currency code, display order, visibility; saved menu.
- **Business rules / validation:** Price is a non-negative decimal with two fraction digits and an ISO 4217 currency code (initially `USD`); hidden items are excluded from the public menu; tenant isolation per FR-006 applies.
- **Errors:** Validation failure, forbidden access, unknown section/item.
- **Acceptance criteria:** Given an owner hides a menu item, when a customer views the restaurant menu, then the hidden item is not returned.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002)

### FR-019: Restaurant owner registration
- **Links:** PRD-012, PRD-001
- **Description:** The system shall allow a person to register an account with the restaurant-owner role.
- **Inputs / Outputs:** Registration fields and credentials; owner account.
- **Business rules / validation:** Same identifier and password rules as FR-001; a self-registered owner has no restaurant assignment until they submit a restaurant; the browser cannot grant the administrator role.
- **Errors:** As FR-001; attempt to self-assign a privileged role.
- **Acceptance criteria:** Given a registration request that asks for the administrator role, when it is submitted, then no administrator account is created.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-001)

### FR-020: Restaurant listing submission and approval
- **Links:** PRD-012, PRD-008
- **Description:** The system shall keep a newly submitted restaurant non-public until a platform administrator approves it.
- **Inputs / Outputs:** Restaurant profile submission; admin approve/reject/suspend action with optional reason; listing status.
- **Business rules / validation:** Proposed statuses: `DRAFT` → `PENDING_REVIEW` → `APPROVED` (public) or `REJECTED`; `APPROVED` → `SUSPENDED` → `APPROVED`. The submitting owner is assigned to the restaurant. Admin actions are audited (NFR-008).
- **Errors:** Invalid status transition, forbidden actor, incomplete profile at submission.
- **Acceptance criteria:** Given a restaurant in `PENDING_REVIEW`, when a customer browses public listings, then it is not returned. Given an administrator approves it, when a customer browses, then it is returned.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002)

### FR-021: Restaurant image management
- **Links:** PRD-006, PRD-003
- **Description:** The system shall allow an authorized owner to upload, order, and remove images for an assigned restaurant.
- **Inputs / Outputs:** Image file and alt text; stored image with public URL and display order.
- **Business rules / validation:** Accepted types JPEG, PNG, WebP; maximum file size and image count per restaurant to be confirmed (proposed 5 MB, 20 images); file content type is verified server-side; one image may be marked as cover.
- **Errors:** Unsupported type, file too large, limit reached, forbidden access.
- **Acceptance criteria:** Given a file whose content is not a supported image type, when an owner uploads it, then the system rejects it and stores nothing.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002)

### FR-022: Cuisine categories
- **Links:** PRD-002, PRD-006
- **Description:** The system shall maintain an administrator-managed list of cuisine categories that owners assign to restaurants and customers use as a filter.
- **Inputs / Outputs:** Category name (English and Khmer); category list; restaurant-category assignments.
- **Business rules / validation:** Owners choose only from existing categories; a category in use cannot be hard-deleted.
- **Errors:** Unknown category, duplicate name, forbidden access.
- **Acceptance criteria:** Given restaurants tagged "Khmer" and "Italian", when a customer filters by "Khmer", then only public restaurants tagged "Khmer" are returned.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-002)

### FR-023: Owner booking analytics
- **Links:** PRD-013
- **Description:** The system shall provide an authorized owner with reservation counts by status and total covers for an assigned restaurant over a date range.
- **Inputs / Outputs:** Restaurant, local date range; counts by status, covers, daily series.
- **Business rules / validation:** Dates are interpreted in the restaurant's time zone; the range covers at most 366 days; tenant isolation per FR-006.
- **Errors:** Invalid range, forbidden access.
- **Acceptance criteria:** Given 3 confirmed and 1 cancelled reservation in the range, when the owner requests analytics, then the response reports 3 confirmed and 1 cancelled.
- **Priority:** Should
- **Status:** Verified (2026-12-14, SPEC-005)

### FR-024: Platform statistics
- **Links:** PRD-014
- **Description:** The system shall provide platform administrators with counts of users by role, restaurants by listing status, and reservations by status.
- **Inputs / Outputs:** Optional date range; aggregate counts.
- **Business rules / validation:** Admin-only; aggregates contain no personal data. Deleted accounts are not counted as users (CR-002).
- **Errors:** Forbidden, invalid range.
- **Acceptance criteria:** Given an owner account, when it requests platform statistics, then the system denies the request.
- **Priority:** Should
- **Status:** Verified (2026-12-14, SPEC-006)

### FR-025: Session refresh and logout
- **Links:** PRD-001
- **Description:** The system shall let an authenticated user renew a session with a refresh credential and end the session on logout.
- **Inputs / Outputs:** Refresh credential; new access credential and rotated refresh credential; logout confirmation.
- **Business rules / validation:** Each refresh credential is single-use; reuse of a rotated credential revokes the whole session, except that within 10 seconds of its rotation, while its replacement is unused, it may be exchanged again for a new replacement; logout revokes the refresh credential server-side; suspended accounts cannot refresh.
- **Errors:** Missing, expired, revoked, or reused refresh credential.
- **Acceptance criteria:** Given a refresh credential that was already used once, when it is presented again more than 10 seconds later or after its replacement was used, then the request is rejected and the session's newer credential is also revoked. Given a rotated credential whose replacement is unused, when it is presented again within 10 seconds, then a new credential is issued and the unused replacement no longer works.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-001)

### FR-026: Administrator reservation monitoring
- **Links:** PRD-008
- **Description:** The system shall let a platform administrator list reservations of all restaurants.
- **Inputs / Outputs:** Date range, status, restaurant, booking reference, page; reservation summaries with restaurant, time, party size, status and guest name.
- **Business rules / validation:** Admin-only and read-only. Dates are each restaurant's local dates; the range covers at most 31 days. A search by reference ignores the date range. Guest phone numbers and notes are not returned.
- **Errors:** Forbidden, invalid range, invalid filter.
- **Acceptance criteria:** Given reservations at two restaurants on a date, when an administrator lists that date, then both are returned. Given an owner account, when it requests the list, then the system denies the request.
- **Priority:** Should
- **Status:** Verified (2026-12-14, SPEC-006)

### FR-027: Administrator reservation cancellation
- **Links:** PRD-008
- **Description:** The system shall let a platform administrator cancel a confirmed reservation before it starts (D-005).
- **Inputs / Outputs:** Reservation, reason; cancelled reservation and audit event.
- **Business rules / validation:** A reason of 1 to 500 characters is required and shown to the customer and the restaurant. The reservation records that the platform cancelled it. The table becomes free.
- **Errors:** Forbidden, unknown reservation, already started or final, missing reason.
- **Acceptance criteria:** Given a confirmed reservation that has not started, when an administrator cancels it with a reason, then it is `CANCELLED` by the platform and the customer sees the reason.
- **Priority:** Should
- **Status:** Verified (2026-12-14, SPEC-006)

### FR-028: Audit log review
- **Links:** PRD-008
- **Description:** The system shall let a platform administrator review audit events.
- **Inputs / Outputs:** Action, restaurant, actor, date range, page; events with time, actor, action, target and details, newest first.
- **Business rules / validation:** Admin-only. No user can change or delete events. The system removes events older than 2 years (CR-001). Details contain no credentials, tokens or contact data.
- **Errors:** Forbidden, invalid filter.
- **Acceptance criteria:** Given an administrator suspended a restaurant, when the audit log is filtered by that restaurant, then an event names the administrator, the action and the time.
- **Priority:** Should
- **Status:** Verified (2026-12-14, SPEC-006)

### FR-029: Password reset by administrator-issued link
- **Links:** PRD-008, PRD-001
- **Description:** The system shall let a platform administrator issue a one-time link with which a user sets a new password (D-009).
- **Inputs / Outputs:** User; link with expiry. Link token, new password; confirmation.
- **Business rules / validation:** The link works once, expires after 24 hours and is replaced by a newer one. The administrator never sees or sets the password. Setting the password ends the user's sessions. Only a hash of the token is stored.
- **Errors:** Forbidden, invalid or expired link, weak password, rate limit.
- **Acceptance criteria:** Given a link issued for a user, when the user sets a new password with it, then the new password signs in, the old one does not, and the link no longer works.
- **Priority:** Must
- **Status:** Verified (2026-12-14, SPEC-006)

### FR-030: Account deletion by administrator
- **Links:** PRD-008, PRD-001
- **Description:** The system shall let a platform administrator delete a user account by removing its personal data, keeping the records that refer to it.
- **Inputs / Outputs:** User; confirmation.
- **Business rules / validation:** Admin-only, never your own account. Cannot be undone. Email, name, phone, password and sessions are removed; the customer's upcoming reservations are cancelled and guest details on all their reservations are removed. An owner cannot be deleted while a restaurant of theirs is published or has upcoming reservations.
- **Errors:** Forbidden, not found, already deleted, owner still in use.
- **Acceptance criteria:** Given a customer with a past and an upcoming reservation, when an administrator deletes the account, then the customer cannot sign in, the upcoming reservation is cancelled and neither reservation shows their name, phone or notes.
- **Priority:** Must
- **Status:** Verified (2026-12-15, SPEC-008)

### FR-031: Guest detail retention
- **Links:** PRD-005, PRD-001
- **Description:** The system shall remove guest name, phone and notes from a reservation 12 months after the visit ended.
- **Inputs / Outputs:** None; runs daily.
- **Business rules / validation:** Free-text cancellation reasons are removed with them. Date, party size, table and status are kept.
- **Errors:** None shown to users.
- **Acceptance criteria:** Given a reservation that ended 12 months and a day ago, when the daily job runs, then it has no guest name, phone or notes and still counts in the statistics.
- **Priority:** Must
- **Status:** Verified (2026-12-15, SPEC-008)

### FR-032: Audit event retention
- **Links:** PRD-008
- **Description:** The system shall delete audit events 2 years after they occurred.
- **Inputs / Outputs:** None; runs daily.
- **Business rules / validation:** No user can delete events (FR-028 as amended by CR-001).
- **Errors:** None shown to users.
- **Acceptance criteria:** Given events older and younger than 2 years, when the daily job runs, then only the older ones are deleted.
- **Priority:** Must
- **Status:** Verified (2026-12-15, SPEC-008)

### FR-033: Directions link on the restaurant page
- **Links:** PRD-003
- **Description:** The system shall show a link that opens Google Maps directions to a published restaurant on its public page when the restaurant has a latitude and a longitude.
- **Inputs / Outputs:** The restaurant's stored latitude and longitude; an external link.
- **Business rules / validation:** The link leaves the platform; the platform loads no map, script, image or font from Google and needs no API key, so NFR-011 is unchanged. The link sends no page address to Google. The link text is in the page language (`en`, `km`) and says that it opens Google Maps. No link is shown when either coordinate is missing. The link opens directions to the coordinates in a new browser tab (FR-Q-010).
- **Errors:** None shown to users.
- **Acceptance criteria:** Given a published restaurant at latitude 11.5564 and longitude 104.9282, when a customer opens its page in `en` or `km`, then a link to Google Maps directions to 11.5564,104.9282 is shown. Given a published restaurant with no coordinates, when a customer opens its page, then no Google Maps link is shown.
- **Priority:** Should
- **Status:** Verified (2026-12-16, SPEC-009)

### FR-034: Reservation entered by the owner
- **Links:** PRD-016, PRD-007
- **Description:** The system shall let an authorized restaurant owner create a reservation for a guest who has no account on the platform.
- **Inputs / Outputs:** Restaurant, source (phone or walk-in), guest name, optional guest phone, start date and time, party size, optional notes, optional table; booking reference, assigned table and status `CONFIRMED`.
- **Business rules / validation:** Tenant isolation as in FR-006. The same guarantee as FR-011 and NFR-002: no table is allocated twice for overlapping periods, whether the reservations were made online or by the owner. Party-size limits, the booking horizon and opening hours apply as online; the minimum lead time and the slot grid do not; the start may be up to 30 minutes in the past; the duration is the restaurant's normal duration (FR-Q-011). The server assigns the smallest free table that fits, unless the owner picks a specific free table, which must still fit the party (FR-Q-012, amends D-001 for owners only). The reservation follows the existing lifecycle (D-005); it appears in the owner's reservation list (FR-014), owner analytics (FR-023), administrator monitoring (FR-026) and platform statistics (FR-024), labelled with its source. Guest name, phone and notes are removed after 12 months (FR-031). The action is audited (NFR-008). No payment.
- **Errors:** Forbidden, invalid fields, no free table fits the party, chosen table not free or too small or too large, outside opening hours or the horizon, start more than 30 minutes in the past.
- **Acceptance criteria:** Given a restaurant whose only table for 4 is free at 19:00, when the owner records a phone booking for 4 at 19:00 and a customer then asks for 4 at 19:00 online, then 19:00 is not offered and a booking attempt is refused as unavailable. Given an online booking and an owner booking submitted at the same moment for the last fitting table, when both are processed, then at most one succeeds. Given owner A, when A submits a reservation for restaurant B, then it is refused and nothing is created.
- **Priority:** Should
- **Status:** Verified (2026-12-16)

### FR-035: Telegram chats for booking alerts
- **Links:** PRD-009
- **Description:** The system shall let an authorized restaurant owner manage which Telegram chats receive the restaurant's booking alerts.
- **Inputs / Outputs:** Restaurant; a link request, or a chat to remove; the list of linked chats with their last delivery result.
- **Business rules / validation:** Tenant isolation as in FR-006. Linking must prove that the person controls the chat: it is completed from inside Telegram with a one-time code that expires after 15 minutes (FR-Q-014). Private chats and group chats can be linked; at most 3 chats per restaurant. Removing a chat stops alerts to it for later events. Linking and removing are audited (NFR-008).
- **Errors:** Forbidden, code expired or already used, chat limit reached, unknown chat.
- **Acceptance criteria:** Given a chat linked to restaurant A, when a reservation is made at restaurant B, then that chat receives nothing. Given a linked chat, when the owner removes it, then a later booking sends no alert to it. Given a code issued 16 minutes ago, when it is used from Telegram, then no chat is linked.
- **Priority:** Should
- **Status:** Approved (2026-12-16)

### FR-036: Booking emails to customers
- **Links:** PRD-009
- **Description:** The system shall email a customer when their reservation is confirmed or cancelled.
- **Inputs / Outputs:** Reservation event; one email to the account's email address; a delivery status.
- **Business rules / validation:** Only when email delivery is switched on by server configuration. Deferred: not in the 2026-12-16 round (FR-Q-013). The email is in the customer's preferred language (`en` or `km`), shows times in the restaurant's time zone, and contains the restaurant name, start time, party size and booking reference; a cancellation email also says who cancelled and, for a restaurant or administrator cancellation, the reason. Reservations entered by the owner (FR-034) send no email. A failed delivery never undoes the reservation (NFR-016).
- **Errors:** Mail service unreachable, address rejected, retries exhausted.
- **Acceptance criteria:** Given email delivery is on, when a customer whose language is `km` books, then one email in Khmer with the restaurant name, local start time, party size and reference is sent to their address. Given email delivery is off, when a customer books, then no email is sent and the booking succeeds.
- **Priority:** Could
- **Status:** Draft

### FR-037: Telegram greeting with links into the platform
- **Links:** PRD-017
- **Description:** The system shall answer a person who starts a private conversation with the platform's Telegram bot without a restaurant link code with one welcome message that offers ways into the platform.
- **Inputs / Outputs:** A start command in a private chat with no valid-looking link code; one reply in that chat: a short welcome in English and Khmer, with buttons that open the platform's home page in English, the home page in Khmer, the restaurant list and the person's reservations.
- **Business rules / validation:** Only when the Telegram channel is switched on (D-009 as amended by CR-005). The buttons point at the platform's public web address. A start command with a link code keeps the behaviour of FR-035, and no welcome is sent for it. Nothing about the person is stored: no chat id, name or language (BR-005). Where the greeting appears outside private chats, and the language of the two shortcut buttons: FR-Q-018 and FR-Q-020. Telegram's in-app browser behaviour and the framing rules of NFR-011: FR-Q-019.
- **Errors:** Telegram unreachable or the reply refused: no reply, nothing else affected.
- **Acceptance criteria:** Given the channel is on, when a person sends `/start` with no code in a private chat with the bot, then the bot sends exactly one reply containing the English and Khmer welcome and the menu of FR-038 in the person's language, whose shortcuts open the home page, the restaurant list and the reservations page in that language (changed by CR-007, 2026-12-16; was: four buttons to `<public address>/en`, `<public address>/km`, the restaurant list and the reservations page). Given an owner sends `/start <code>` with a valid code, when the bot answers, then the chat is linked as in FR-035 and no welcome is sent. Given the channel is off, when anyone sends `/start`, then nothing is sent.
- **Priority:** Could
- **Status:** Approved (2026-12-16)

### FR-038: Telegram bot menu in private chats
- **Links:** PRD-017
- **Description:** The system shall keep a menu of shortcuts under the message field of a private chat with the platform's Telegram bot, and answer each shortcut.
- **Inputs / Outputs:** A shortcut chosen from the menu in a private chat; one reply in that chat. Shortcuts: book a table, restaurants, my reservations, cuisines, for owners, language, help and guide.
- **Business rules / validation:** Only when the Telegram channel is on. The menu is in English or Khmer; the language shortcut swaps it, and nothing about the person is stored (BR-005). "Cuisines" lists only cuisines that at least one public restaurant has, each opening the restaurant list filtered by it. Groups, channels and the restaurant link code flow (FR-035) behave as before. Which reply carries the menu, how the language is chosen, and what happens to other text: FR-Q-021 to FR-Q-025.
- **Errors:** Telegram unreachable or the reply refused: no reply, nothing else affected.
- **Acceptance criteria:** Given the channel is on, when a person starts the bot in a private chat, then the reply carries the menu in the person's language. Given the menu is in Khmer, when the person chooses the language shortcut, then the bot answers with the menu in English and stores nothing. Given two cuisines of which only one belongs to a public restaurant, when the person chooses "Cuisines", then only that cuisine is listed, with a link to the restaurant list filtered by it. Given a group chat, when anyone sends a menu label, then nothing is sent.
- **Priority:** Could
- **Status:** Approved (2026-12-16)

## 2. Non-Functional Requirements

### NFR-001: Tenant data isolation
- **Links:** PRD-006, PRD-007, PRD-008
- **Category:** Security
- **Requirement:** All private restaurant and reservation operations shall enforce authorization on the server using the authenticated principal and explicit assignments.
- **How verified:** Automated positive and negative authorization tests across customer, owner, staff, and admin roles.
- **Status:** Verified (2026-12-14, SPEC-001, SPEC-002, SPEC-003)

### NFR-002: Reservation consistency
- **Links:** PRD-004, PRD-005
- **Category:** Reliability / Data integrity
- **Requirement:** Concurrent booking attempts shall not create overlapping allocations beyond the configured table/capacity rules.
- **How verified:** Integration tests with concurrent transactions against the production database engine (PostgreSQL).
- **Status:** Verified (2026-12-14, SPEC-003)

### NFR-003: Time-zone correctness
- **Links:** PRD-004, PRD-005, PRD-006
- **Category:** Correctness
- **Requirement:** Reservation instants shall be persisted consistently and interpreted using each restaurant's configured IANA time zone.
- **How verified:** Tests for local date boundaries, UTC conversion, overnight hours, and daylight-saving transitions where applicable.
- **Status:** Verified (2026-12-14, SPEC-003)

### NFR-004: Password and session security
- **Links:** PRD-001
- **Category:** Security
- **Requirement:** Passwords shall be stored using a modern adaptive password hash; authenticated sessions shall use a documented secure token/session design with appropriate expiry, revocation, and CSRF protections where applicable.
- **How verified:** Security configuration review and authentication/session integration tests.
- **Status:** Verified (2026-12-14, SPEC-001)

### NFR-005: API input validation and error handling
- **Links:** PRD-001, PRD-002, PRD-005, PRD-006, PRD-007, PRD-008
- **Category:** Security / Reliability
- **Requirement:** API inputs shall be validated at trust boundaries and errors shall not expose stack traces, secrets, or private records.
- **How verified:** Validation tests and error-response inspection.
- **Status:** Verified (2026-12-14, SPEC-001, SPEC-002, SPEC-003)

### NFR-006: Accessibility
- **Links:** PRD-002, PRD-003, PRD-004, PRD-005
- **Category:** Accessibility
- **Requirement:** Customer-facing reservation journeys shall support keyboard operation, visible focus, semantic labels, and accessible form errors. Target conformance level: WCAG 2.2 Level AA.
- **How verified:** Automated accessibility checks plus manual keyboard and screen-reader review.
- **Status:** Approved

### NFR-007: Performance targets
- **Links:** PRD-002, PRD-004, PRD-005
- **Category:** Performance
- **Requirement:** With 50 concurrent users on a dataset of 200 restaurants, the p95 response time of restaurant search and of availability lookup shall be below 300 ms (owner, 2026-12-14; audit G-5).
- **How verified:** Repeatable load tests against a documented environment and dataset.
- **Status:** Verified (2026-12-14, SPEC-007)

### NFR-008: Auditability
- **Links:** PRD-006, PRD-007, PRD-008
- **Category:** Auditability
- **Requirement:** Sensitive administrative and restaurant-operator changes shall record actor, action, target, and timestamp without logging credentials or unnecessary personal data.
- **How verified:** Integration tests and audit-log review.
- **Status:** Verified (2026-12-14, SPEC-002, SPEC-003)

### NFR-009: Localization (English and Khmer)
- **Links:** PRD-015
- **Category:** Usability / Localization
- **Requirement:** All interface text shall come from per-locale message catalogs for `en` and `km`; dates and times shall be formatted for the selected locale in the restaurant's time zone; Khmer text shall render with a font that supports Khmer script. Whether the `km` catalog must be complete at MVP launch is pending (D-012).
- **How verified:** Automated check that every `en` message key exists in `km`; rendering checks in both locales.
- **Status:** Verified (2026-12-14, SPEC-004)

### NFR-010: Monetary values
- **Links:** PRD-011
- **Category:** Correctness
- **Requirement:** Monetary amounts shall be stored as exact decimals (never binary floating point) together with an ISO 4217 currency code; the initial platform currency is USD.
- **How verified:** Unit and persistence tests on amount round-tripping and validation.
- **Status:** Verified (2026-12-14, SPEC-002)

### NFR-011: Browser security headers
- **Links:** PRD-001, PRD-006, PRD-008
- **Category:** Security
- **Requirement:** Web pages shall be sent with headers that forbid framing by other sites, stop content-type guessing, restrict where scripts, styles, images and connections may come from to the platform's own origin, and do not send full page addresses to other sites.
- **How verified:** Header checks and a browser run with no policy violations.
- **Status:** Verified (2026-12-14, SPEC-007)

### NFR-012: Image storage
- **Links:** PRD-003, PRD-006
- **Category:** Reliability / Security
- **Requirement:** In production, uploaded images shall be stored outside the application server in private object storage and be readable by the public only through the platform.
- **How verified:** Integration tests against S3-compatible storage.
- **Status:** Verified (2026-12-15, SPEC-008)

### NFR-013: Availability
- **Links:** PRD-002, PRD-004, PRD-005
- **Category:** Availability
- **Requirement:** The platform shall be available at least 99.5% of each calendar month, excluding announced maintenance.
- **How verified:** Monthly report of an external monitor; only possible after a month of operation.
- **Status:** Approved

### NFR-014: Backup and recovery
- **Links:** PRD-005, PRD-006
- **Category:** Reliability
- **Requirement:** After loss of the server, the platform shall be restorable within 4 hours with at most 24 hours of data lost, from encrypted backups kept off the server.
- **How verified:** Backup checks and a timed restore drill.
- **Status:** Approved

### NFR-015: Log and backup retention
- **Links:** PRD-001, PRD-008
- **Category:** Privacy
- **Requirement:** Server logs and backups shall be deleted after 30 days.
- **How verified:** Configuration and script tests.
- **Status:** Approved

### NFR-016: Notification delivery
- **Links:** PRD-009
- **Category:** Reliability
- **Requirement:** A notification shall be sent only after the reservation change it reports is committed. A failed or slow delivery shall not fail, undo or delay the reservation response beyond the NFR-007 targets. Each notification shall be tried up to 5 times over at least 30 minutes; one that still fails shall be recorded with its reason in the server log and in the notification's record. Notification records shall be deleted after 30 days. Credentials for delivery services shall come from the server's environment and never from the repository; with no credentials configured, the channel is off and bookings work as before.
- **How verified:** Integration tests with a delivery service that fails, rejects and times out; the NFR-007 load test with notifications on; secret scan.
- **Status:** Verified (2026-12-16)

## 3. Data Requirements

Proposed entities are documented in `docs/database/ERD.md`. Personal data includes account identifiers and customer contact details. Access must be role- and assignment-scoped. Retention and deletion: FR-030 to FR-032 and NFR-015; the owner checks them against local law before launch. Reservation records should preserve historical references; use status changes/soft deletion where required rather than destructive deletion.

## 4. Integrations

- Email provider: TBD; optional for MVP until selected. Customer emails (FR-036) are deferred (FR-Q-013).
- Telegram: owner booking alerts through the platform's own bot (FR-016, FR-035; CR-005, 2026-12-16).
- Image/object storage: TBD.
- Maps/geocoding: TBD; can be deferred. A plain outbound Google Maps directions link is allowed (FR-033; CR-003, 2026-12-16); no map script, image or API key.
- No payment integration in initial release.

## 5. Open Questions / Change Requests

- [x] FR-Q-001: Confirm authentication identifier and whether guest booking is supported. **Answer (owner, 2026-12-14):** email + password; JWT access and rotating refresh tokens; no guest booking (D-004).
- [x] FR-Q-002: Confirm table allocation algorithm (specific table assignment, table combinations, or capacity pools). **Answer (owner, 2026-12-14):** smallest fitting single table, assigned by the server (D-001).
- [x] FR-Q-003: Confirm reservation duration, slot interval, buffer, booking horizon, and max party size. **Answer (owner, 2026-12-14):** restaurant-configurable defaults: 15-min slots, 90-min duration, 0 buffer, 60-day horizon, 60-min lead time, party 1–20 (D-002).
- [x] FR-Q-004: Confirm reservation state machine and allowed actor transitions. **Answer (owner, 2026-12-14):** instant `CONFIRMED`; transitions per D-005.
- [x] FR-Q-005: Confirm cancellation and no-show policy. **Answer (owner, 2026-12-14):** customer cutoff 2 h before start, restaurant-configurable; restaurant may cancel before start with a reason; owner marks no-show after start (D-005, D-006).
- [x] FR-Q-006: Confirm exact restaurant owner/staff/admin permission matrix. **Answer (owner, 2026-12-14):** global roles CUSTOMER, RESTAURANT_OWNER, ADMIN; owner access via restaurant membership; no staff role in MVP (D-007).
- [x] FR-Q-007: Confirm notification provider and MVP inclusion. **Answer (owner, 2026-12-14):** no provider in MVP; admin handles password resets (D-009).
- [x] FR-Q-008: Confirm numeric performance and availability objectives. **Answer (owner, 2026-12-14):** p95 < 300 ms for search and availability, 50 concurrent users, 200-restaurant dataset (NFR-007, audit G-5). No uptime (service availability) objective is set; it is raised again with deployment (Phase 9).
- [x] FR-Q-009: Confirm data retention, account deletion, and privacy obligations. **Answer (owner, 2026-12-14):** administrator-run account anonymisation; owners with a published restaurant or upcoming reservations cannot be deleted; guest details anonymised after 12 months; audit events kept 2 years; logs and backups 30 days. The owner will verify legal compliance before launch.
- [x] CR-001 (approved by the owner, 2026-12-14; change to FR-028, needed by FR-032): "Events cannot be changed or deleted" became "No user can change or delete events. The system removes events older than 2 years."
- [x] CR-002 (approved by the owner, 2026-12-15; change to Verified FR-024): user counts in the platform statistics leave out deleted accounts (FR-030).

Post-MVP round, raised 2026-12-16 from the owner's brief (directions link, phone and walk-in bookings, notifications). The owner approved all of it on 2026-12-16, with every proposal as written.

- [x] CR-003 (approved by the owner, 2026-12-16; change to Approved D-014; adds FR-033): D-014 says "No map provider in MVP". Proposed amendment: "A plain link to Google Maps directions, built from the stored coordinates, is allowed on the public restaurant page. No embedded map, map script, map image or API key." FR-005 and NFR-011 stay as they are.
- [x] CR-004 (approved by the owner, 2026-12-16; takes up SPEC-005 §9.2; adds PRD-016 and FR-034): phone and walk-in bookings entered by the owner, deferred in SPEC-005 §9.2, become FR-034. Effects on approved items: a reservation no longer always belongs to a customer account (FR-011 keeps its rule for online bookings; the data change needs a new migration, never an edit of V4); D-001 changes only if FR-Q-012 lets the owner pick the table; FR-014, FR-023, FR-024 and FR-026 keep their wording and also count these reservations.
- [x] CR-005 (approved by the owner, 2026-12-16; change to Approved D-009; rewords Draft FR-016, adds FR-035, FR-036 and NFR-016, updates Draft PRD-009): D-009 says "No email provider in MVP ... `NotificationPort` interface with a logging implementation". Proposed amendment: "Post-MVP: Telegram alerts to restaurant chats and, when configured, customer emails, sent through a `NotificationPort` interface; each channel is switched on by server configuration and off without it." Note: no `NotificationPort` exists in the code today (password resets use administrator-issued links, FR-029), so it would be created in this work.
- [x] FR-Q-010 (FR-033): Which Google Maps link? (a) Directions to the coordinates (`https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`); Google asks for the starting point, or uses the phone's location. (b) A pin at the coordinates (`.../maps/search/?api=1&query=LAT,LNG`), with Directions one tap away. Proposal: (a), opened in a new tab with `rel="noopener noreferrer"` and visible text saying it opens Google Maps. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-011 (FR-034): Which booking rules apply to owner-entered reservations? Proposal: party size, horizon and opening hours apply as online; the minimum lead time and the slot grid do not (a walk-in starts now, at any minute); the start may be up to 30 minutes in the past, for a guest already seated; the duration is the restaurant's normal duration. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-012 (FR-034, D-001): Who chooses the table? (a) Always the server, the smallest free table that fits (D-001 unchanged). (b) The server by default, or a specific free table the owner picks, which must still fit the party (amends D-001 for owners only; customers still never pick). Proposal: (b), because staff often know where they seat a walk-in. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-013 (FR-016, FR-036): Which channels in this round? (a) Telegram alerts to restaurants only; customer email later. (b) Both now. Email needs a mail service account and a sending domain set up by the owner, and the platform does not verify email addresses (D-009), so some mails will go to mistyped addresses. Proposal: (a). **Answer (owner, 2026-12-16):** (a), Telegram alerts only; FR-036 stays Draft.
- [x] FR-Q-014 (FR-035): How is a chat linked? Proposal: the owner presses "Connect Telegram" in the dashboard, which opens the platform's bot with a one-time code; for a group, the owner adds the bot to the group and sends the code there. The bot is created by the owner with Telegram's BotFather and its token is put in the server environment. Receiving the code: (a) the server asks Telegram for new messages every few seconds (works without a public address, one server as in D-018), or (b) Telegram calls a webhook on the server (needs the public HTTPS address and a secret header). Proposal: (a). **Answer (owner, 2026-12-16):** as proposed; (a).
- [x] FR-Q-015 (FR-016): Which events send an alert? Proposal: online booking created; cancelled by the customer; cancelled by an administrator. Not: the owner's own actions (cancel, complete, no-show, owner-entered bookings); no reminders. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-016 (FR-016): What does an alert contain, and in which language? Messages stay in Telegram after the platform deletes guest details (FR-031: 12 months), and Telegram is a third party. Proposal: restaurant name, local date and time, party size, booking reference and the guest's first name; no phone number and no notes; a link to the reservation in the owner dashboard; written in the language of the owner who linked the chat. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-017: Order of work. Proposal: FR-033 first (web only, small), then FR-034 (database change and a new owner screen), then FR-016, FR-035, NFR-016 (and FR-036 if chosen in FR-Q-013), each with its own SPEC, tests, verify report and commit. **Answer (owner, 2026-12-16):** as proposed.

Telegram greeting round, raised 2026-12-16 from the owner's brief (Telegram Mini App greeting). The owner approved all of it on 2026-12-16 as proposed (SPEC-012 §9.1).

- [x] CR-006 (approved by the owner, 2026-12-16; adds PRD-017 and FR-037; changes Approved D-009 and SPEC-011 §2.3; FR-035 and NFR-011 unchanged unless FR-Q-019 (b) is chosen): D-009 as amended by CR-005 uses Telegram only for alerts to restaurant chats. Proposed amendment: "The platform's Telegram bot also greets people who start it without a link code, with buttons into the public site." SPEC-011 §2.3 ignores a `/start` without a code; under this change a `/start` (or `/help`) without a code in a private chat gets the greeting. Linking with `/start <code>`, groups and channels are unchanged, so TC-245 to TC-251 keep their expected results.
- [x] FR-Q-018 (FR-037): Where does the greeting appear? Telegram allows Mini App buttons only in private chats. Proposal: private chats only; in a group a `/start` without a code stays ignored, as today, because groups are used for staff alerts. Alternative: in groups, reply with plain link buttons that open a browser. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-019 (FR-037, NFR-011): Telegram on phones and computers opens a Mini App as a full page in its own browser view, which our framing rules allow. Telegram Web (web.telegram.org) opens it inside a frame, which NFR-011 forbids (`frame-ancestors 'none'`, `X-Frame-Options: DENY`), and there the sign-in cookie (`SameSite=Strict`) would not be sent either. (a) Keep NFR-011 as it is; in Telegram Web the Mini App panel stays empty, so the greeting also carries one plain "Open in browser" link button that works in every Telegram app. (b) Change Verified NFR-011 to let `https://web.telegram.org` frame the site and drop `X-Frame-Options`; browsing would work in Telegram Web, signing in still would not. Proposal: (a). **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-020 (FR-037): Which language do the "Restaurants" and "My reservations" buttons use? Proposal: the language Telegram reports for the person (`km` for Khmer, otherwise English), with the label in that language; the two "home page" buttons are always one English and one Khmer, as in the brief. **Answer (owner, 2026-12-16):** as proposed.

Telegram menu round, raised 2026-12-16 from the owner's brief (persistent 2-column menu). The owner approved all of it on 2026-12-16 as proposed (SPEC-013 §9.1).

- [x] CR-007 (approved by the owner, 2026-12-16; adds FR-038; changes Approved FR-037 and Implemented SPEC-012 §2.1 to §2.2): FR-037's acceptance says the `/start` reply has four buttons, to `/en`, `/km`, the restaurant list and the reservations page. A Telegram message carries either buttons under the message or a menu under the message field, not both. Proposed FR-037 acceptance: "then the bot sends exactly one reply containing the English and Khmer welcome and the menu of FR-038 in the person's language; its shortcuts open the home page, the restaurant list and the reservations page in that language". SPEC-012 §2.1 ignores plain text in private chats; under this change a menu label is answered (FR-038) and other text gets a hint (FR-Q-024). Groups, channels and `/start <code>` unchanged.
- [x] FR-Q-021 (FR-038, FR-037): What does `/start` send? (a) One photo card (SPEC-012) with the menu attached and no buttons under it; "Book a table" opens the home page in the menu's language, and "Language" switches. (b) The photo card keeps its buttons (both languages' home pages), and a second short message installs the menu. Proposal: (a), one message. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-022 (FR-038): How is the language chosen without storing it? Proposal: at `/start` from the language Telegram reports (`km` gives Khmer, otherwise English); after that every shortcut is answered in the language of the label tapped, because each label exists in both languages; "Language" answers with the other language's menu. Free text is answered in the Telegram language. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-023 (FR-038): Which cuisines? Proposal: cuisines that at least one public (approved) restaurant has, in alphabetical order in the menu's language, as buttons 2 per row (at most 20, then "All restaurants"), each opening `/<lang>/restaurants?cuisine=<slug>`. Alternative: every cuisine, including ones no public restaurant has yet. **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-024 (FR-038): Other text in a private chat (not a menu label, not a command)? (a) A short bilingual hint, "Choose from the menu below", with the menu sent again; this also gives an old or hidden menu back. (b) Ignore it, as today. Proposal: (a). **Answer (owner, 2026-12-16):** as proposed.
- [x] FR-Q-025 (FR-038, FR-037): What do `/help`, "Help & guide" and "For owners" answer? Proposal: `/help` and "Help & guide" give the same bilingual 4-step guide with an "Open in browser" link; "For owners" explains how to register a restaurant and connect alerts, with buttons to the owner dashboard (`/<lang>/owner`) and registration (`/<lang>/register`). `/start` keeps the photo card. **Answer (owner, 2026-12-16):** as proposed.

## 6. Change Log

| Date | ID | Change | Approved by |
|---|---|---|---|
| 2026-12-14 | FR-BASE | Initial functional and non-functional requirements draft | Project owner |
| 2026-12-14 | FR-018..FR-025, NFR-009, NFR-010 | Added requirements from owner implementation brief | Project owner |
| 2026-12-14 | FR-001..FR-015, FR-018..FR-025, NFR-001..NFR-010 | Approved; FR-016, FR-017 stay Draft (post-MVP) | Project owner |
| 2026-12-14 | FR-001, FR-002, FR-019, FR-025, NFR-004 | Verified (`docs/verify/VERIFY-2026-12-14-spec-001-authentication.md`). NFR-001 and NFR-005 stay Approved until restaurant and reservation endpoints are verified (Phases 3–4) | Project owner |
| 2026-12-14 | FR-003, FR-005, FR-007, FR-018, FR-020, FR-021, FR-022, NFR-010 | Verified (`docs/verify/VERIFY-2026-12-14-spec-002-restaurants.md`). FR-004, FR-006, FR-008, NFR-001, NFR-005, NFR-008 stay Approved until Phase 4 covers tables, availability, reservations and their isolation, validation and audit cases | Project owner |
| 2026-12-14 | FR-004, FR-006, FR-008..FR-014, NFR-001, NFR-002, NFR-003, NFR-005, NFR-008 | Verified (`docs/verify/VERIFY-2026-12-14-spec-003-reservations.md`). FR-015, FR-023, FR-024, NFR-006, NFR-007, NFR-009 stay Approved | Project owner |
| 2026-12-14 | NFR-006 | Target conformance level recorded: WCAG 2.2 Level AA (SPEC-004 §9.1 #10). NFR-006 stays Approved until the manual screen-reader review TC-120 is recorded | Project owner |
| 2026-12-14 | NFR-009 | Verified for the customer interface (`docs/verify/VERIFY-2026-12-14-spec-004-customer-frontend.md`). The native-speaker Khmer review (CHORE-013) stays a pre-launch gate; `en`/`km` checks continue for the Phase 6 and 7 screens | Project owner |
| 2026-12-14 | FR-023 | Maximum date range set to 366 days (SPEC-005 §9.1 #2) | Project owner |
| 2026-12-14 | FR-025 | 10-second grace period for a rotated credential whose replacement is unused (BUG-003; amends D-004) | Project owner |
| 2026-12-14 | FR-023 | Verified (`docs/verify/VERIFY-2026-12-14-spec-005-owner-dashboard.md`) | Project owner |
| 2026-12-14 | FR-026..FR-029 | Added as Draft for Phase 7 (SPEC-006): reservation monitoring, administrator cancellation, audit log review, password reset link | Not yet approved |
| 2026-12-14 | FR-026..FR-029 | Approved for Phase 7, with SPEC-006 and its §9.1 choices | Project owner |
| 2026-12-14 | FR-015, FR-024, FR-026..FR-029 | Verified (`docs/verify/VERIFY-2026-12-14-spec-006-admin-dashboard.md`) | Project owner |
| 2026-12-14 | NFR-007 | Numeric targets approved: p95 < 300 ms for search and availability, 50 concurrent users, 200-restaurant dataset (FR-Q-008, BR-Q-009, audit G-5) | Project owner |
| 2026-12-14 | NFR-011 | Added as Draft for Phase 8 (SPEC-007): browser security headers | Not yet approved |
| 2026-12-14 | NFR-011 | Approved for Phase 8, with SPEC-007 and its §9.1 choices | Project owner |
| 2026-12-14 | NFR-007, NFR-011 | Verified (`docs/verify/VERIFY-2026-12-14-spec-007-quality-hardening.md`). NFR-006 stays Approved (TC-120) | Project owner |
| 2026-12-14 | FR-030..FR-032, NFR-012..NFR-015 | Added as Draft for Phase 9 (SPEC-008), from the owner's retention, hosting and uptime decisions | Not yet approved |
| 2026-12-14 | FR-028 | CR-001: no user can change or delete audit events; the system removes events older than 2 years. FR-028 stays Verified for the rest; the removal is verified with FR-032 | Project owner |
| 2026-12-14 | FR-030..FR-032, NFR-012..NFR-015 | Approved, with SPEC-008 and its §9.1 choices | Project owner |
| 2026-12-15 | FR-030, FR-031, FR-032, NFR-012 | Verified (`docs/verify/VERIFY-2026-12-15-spec-008-deployment.md`). NFR-013..NFR-015 stay Approved until checked on a real server (CHORE-017) | Project owner |
| 2026-12-15 | FR-024 | CR-002: deleted accounts are not counted in the user statistics | Project owner |
| 2026-12-16 | FR-016, FR-033..FR-036, NFR-016 | Added or reworded as Draft (post-MVP); CR-003..CR-005 and FR-Q-010..FR-Q-017 open | Not yet approved |
| 2026-12-16 | FR-016, FR-033, FR-034, FR-035, NFR-016 | Approved with CR-003..CR-005 and FR-Q-010..FR-Q-017 as proposed; answers written into the requirements. FR-036 stays Draft (FR-Q-013) | Project owner |
| 2026-12-16 | FR-033 | Verified (`docs/verify/VERIFY-2026-12-16-spec-009-directions-link.md`) | Project owner |
| 2026-12-16 | FR-034 | Verified (`docs/verify/VERIFY-2026-12-16-spec-010-owner-bookings.md`) | Project owner |
| 2026-12-16 | FR-037 | Added as Draft (Telegram greeting); CR-006 and FR-Q-018..FR-Q-020 open | Not yet approved |
| 2026-12-16 | FR-037 | Approved with CR-006 and FR-Q-018..FR-Q-020 as proposed (SPEC-012 §9.1 choices 1 to 6) | Project owner |
| 2026-12-16 | FR-038 | Added as Draft (Telegram bot menu); CR-007 (on FR-037) and FR-Q-021..FR-Q-025 open | Not yet approved |
| 2026-12-16 | FR-038, FR-037 | FR-038 approved with CR-007 and FR-Q-021..FR-Q-025 as proposed; FR-037 acceptance reworded by CR-007 | Project owner |
| 2026-12-16 | NFR-016 | Verified (`docs/verify/VERIFY-2026-12-16-spec-011-telegram-alerts.md`). FR-016 and FR-035 stay Approved until the manual TC-257 with a real bot (CHORE-042); the header status line also now lists FR-034 as Verified | Project owner |
