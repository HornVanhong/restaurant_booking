# Product Requirements Document (PRD)

> **Project:** Restaurant Booking Platform
> **Owner:** Project owner
> **Status:** Approved (2026-12-14); post-MVP PRD-009 and PRD-016 Approved (2026-12-16), PRD-010 Draft
> **Last Updated:** 2026-12-16

## 1. Personas

| Persona | Goal | Pain today |
|---|---|---|
| Customer | Find a suitable restaurant and reserve a table | Must contact restaurants individually; availability may be unclear |
| Restaurant owner / manager | Maintain restaurant details and handle incoming reservations | Reservations may be spread across calls, chats, and manual records |
| Platform administrator | Approve/manage platform participants and resolve operational issues | Lacks a central view of participating restaurants and platform accounts |

## 2. Product Requirements / User Stories

### PRD-001: Customer account
- **Links:** BR-002, BR-005
- **Story:** As a customer, I want to register, sign in, sign out, and manage my profile so that I can manage my reservations.
- **Priority:** Must
- **Acceptance (high level):** A customer can create and access an account; protected actions require authentication; users can update permitted profile fields.
- **Status:** Approved

### PRD-002: Restaurant discovery
- **Links:** BR-001
- **Story:** As a customer, I want to browse and search restaurants so that I can find a place to dine.
- **Priority:** Must
- **Acceptance (high level):** Customers can browse active/public restaurants and use the agreed search and filter fields.
- **Status:** Approved

### PRD-003: Restaurant details and menu
- **Links:** BR-001
- **Story:** As a customer, I want to view a restaurant's details, photos, opening hours, location, and menu so that I can decide whether to book.
- **Priority:** Should
- **Acceptance (high level):** Public restaurant pages show only published information and clearly indicate unavailable or incomplete details. Menu display is informational; ordering is not supported.
- **Status:** Approved

### PRD-004: Reservation availability
- **Links:** BR-002
- **Story:** As a customer, I want to see available reservation times for a date and party size so that I can choose a suitable slot.
- **Priority:** Must
- **Acceptance (high level):** Availability reflects restaurant hours, configured booking rules, party size, and existing reservations.
- **Status:** Approved

### PRD-005: Create and manage reservations
- **Links:** BR-002, BR-005
- **Story:** As a customer, I want to create, view, and cancel my reservations so that I can plan my visit.
- **Priority:** Must
- **Acceptance (high level):** A reservation is confirmed only after the server revalidates availability; customers can access only their own reservations; cancellation follows the published policy.
- **Status:** Approved

### PRD-006: Restaurant operations
- **Links:** BR-003
- **Story:** As a restaurant owner or manager, I want to manage my assigned restaurant profile, opening hours, tables, and reservation settings so that online availability is accurate.
- **Priority:** Must
- **Acceptance (high level):** Owners can manage only restaurants assigned to them; changes are validated and reflected in future availability.
- **Status:** Approved

### PRD-007: Reservation management for restaurant staff
- **Links:** BR-003
- **Story:** As restaurant staff, I want to view and update reservations for my restaurant so that I can manage service.
- **Priority:** Must
- **Acceptance (high level):** Staff can view reservations for authorized restaurants and perform only permitted status transitions.
- **Status:** Approved

### PRD-008: Platform administration
- **Links:** BR-004, BR-005
- **Story:** As a platform administrator, I want to manage users, restaurant listings, and access so that the platform operates safely.
- **Priority:** Must
- **Acceptance (high level):** Admin-only operations are protected and audited; admin permissions are distinct from restaurant-owner permissions.
- **Status:** Approved

### PRD-009: Booking notifications
- **Links:** BR-002, BR-003
- **Story:** As a restaurant operator, I want an alert on Telegram when a guest books or cancels online, and as a customer, I want an email when my booking is confirmed or cancelled, so that the relevant people know about changes without watching the website.
- **Priority:** Should (raised from Could, 2026-12-16)
- **Acceptance (high level):** Notifications are sent for the agreed events and channels (FRD FR-Q-013, FR-Q-015); a failed notification is observable and never undoes a booking.
- **Out of scope:** SMS, reminders before the visit, marketing messages.
- **Status:** Approved (2026-12-16); customer email (FRD FR-036) deferred

### PRD-010: Reviews and ratings
- **Links:** BR-001
- **Story:** As a customer, I want to leave feedback after dining so that other customers can make informed choices.
- **Priority:** Could
- **Acceptance (high level):** Review eligibility, moderation, and rating rules are defined before implementation.
- **Status:** Draft

### PRD-011: Menu management
- **Links:** BR-003, BR-001
- **Story:** As a restaurant owner, I want to maintain my restaurant's menus and menu items so that customers see current dishes and prices.
- **Priority:** Must
- **Acceptance (high level):** Owners create, update, reorder, and hide menu sections and items for assigned restaurants; prices carry a currency code; the menu is display-only (no ordering).
- **Status:** Approved

### PRD-012: Restaurant owner onboarding and listing approval
- **Links:** BR-003, BR-004
- **Story:** As a prospective restaurant owner, I want to create an owner account and submit my restaurant so that it can be listed after platform review.
- **Priority:** Must
- **Acceptance (high level):** A submitted restaurant is not public until an administrator approves it; the owner sees its review status; an administrator can reject with a reason or suspend a listing.
- **Status:** Approved

### PRD-013: Owner booking analytics
- **Links:** BR-003
- **Story:** As a restaurant owner, I want summary booking figures for my restaurant so that I can plan staffing and capacity.
- **Priority:** Should
- **Acceptance (high level):** Owners see reservation counts by status, covers (guests), and no-show/cancellation counts for a chosen date range, only for assigned restaurants.
- **Status:** Approved

### PRD-014: Platform statistics
- **Links:** BR-004
- **Story:** As a platform administrator, I want platform-wide counts of users, restaurants, and reservations so that I can monitor platform activity.
- **Priority:** Should
- **Acceptance (high level):** Administrators see totals and date-range counts; owners and customers cannot access them.
- **Status:** Approved

### PRD-016: Phone and walk-in bookings
- **Links:** BR-003, BR-002
- **Story:** As a restaurant owner, I want to record bookings that guests make by phone or in person so that the tables they take cannot also be booked online.
- **Priority:** Should
- **Acceptance (high level):** An owner-entered booking blocks its table exactly like an online booking, needs no customer account, and appears in the owner's reservations and analytics labelled as phone or walk-in.
- **Out of scope:** Accounts for these guests, messages to them, table combining, changing the time or party size of a booking.
- **Status:** Approved (2026-12-16)

### PRD-017: Open the platform from Telegram
- **Links:** BR-001, BR-002
- **Story:** As a person who finds the platform's Telegram bot, I want it to greet me and offer a way into the site in my language so that I can look for a restaurant and book a table without searching for the web address.
- **Priority:** Could
- **Acceptance (high level):** Starting the bot without a restaurant code shows a greeting in English and Khmer with buttons that open the site's home page in each language, the restaurant list and the person's own reservations. Restaurant owners still connect chats with a code as before (FR-035).
- **Out of scope:** Signing in with Telegram, booking inside the chat without the site, messages the person did not ask for, payments.
- **Status:** Approved (2026-12-16)

### PRD-015: English and Khmer interface
- **Links:** BR-001, BR-002
- **Story:** As a customer in Cambodia, I want to use the site in English or Khmer so that I can book in the language I read best.
- **Priority:** Should
- **Acceptance (high level):** The user can switch language; interface text, dates, and times display in the chosen language; restaurant-entered content displays as entered.
- **Status:** Approved

## 3. User Flows

### Customer reservation flow
1. Customer opens restaurant discovery.
2. Customer searches or filters restaurants.
3. Customer opens a restaurant detail page.
4. Customer selects date, party size, and a time.
5. System displays available options.
6. Customer signs in or registers if not authenticated.
7. Customer confirms reservation details.
8. Server revalidates availability and creates the reservation atomically.
9. Customer sees confirmation or a conflict response with a chance to choose another time.

### Restaurant owner flow
1. Owner signs in.
2. System loads only restaurants assigned to that owner.
3. Owner updates profile, hours, tables, or reservation settings.
4. Owner views reservations for an authorized restaurant.
5. Owner performs an allowed reservation status action.

### Platform administrator flow
1. Administrator signs in.
2. Administrator views platform-level users and restaurants.
3. Administrator approves, suspends, or updates records according to permissions.
4. Administrative actions are recorded for audit.

## 4. Release Plan

| Release | PRD items | Target date |
|---|---|---|
| MVP | PRD-001 through PRD-008, PRD-011 through PRD-015 | TBD after requirements approval |
| Post-MVP | PRD-009, PRD-010, PRD-016 | TBD |

## 5. Non-Goals

- Online payment, deposits, refunds, and payment processing.
- Food ordering, delivery, and POS integration.
- Native mobile apps.
- Loyalty, coupons, and gift cards.
- AI recommendations.

## 6. Open Questions / Change Requests

- [x] PRD-Q-001: Confirm whether customers may reserve as guests or must create an account. **Answer (owner, 2026-12-14):** an account is required; no guest booking (D-004).
- [x] PRD-Q-002: Confirm restaurant owner onboarding and approval flow. **Answer (owner, 2026-12-14):** self-registration with admin approval, as in PRD-012 (D-003).
- [x] PRD-Q-003: Confirm table assignment versus capacity-based availability. **Answer (owner, 2026-12-14):** server assigns one table; no combining in MVP (D-001).
- [x] PRD-Q-004: Confirm exact reservation statuses and who may transition each status. **Answer (owner, 2026-12-14):** instant confirmation; lifecycle as in D-005.
- [x] PRD-Q-005: Confirm whether menu management is part of MVP or display-only seeded content. **Answer (owner brief, 2026-12-14):** owners manage menus and menu items in MVP (PRD-011); menus remain display-only for customers.
- [ ] PRD-Q-006 (open; post-MVP, with PRD-010): Confirm review eligibility and moderation policy.

## 7. Change Log

| Date | ID | Change | Approved by |
|---|---|---|---|
| 2026-12-14 | PRD-BASE | Initial draft | Project owner |
| 2026-12-14 | PRD-011..PRD-015 | Added stories from owner implementation brief | Project owner |
| 2026-12-14 | PRD-001..PRD-008, PRD-011..PRD-015 | Approved; PRD-009, PRD-010 stay Draft (post-MVP) | Project owner |
| 2026-12-16 | PRD-009, PRD-016 | PRD-009 reworded (Telegram alerts, optional customer email); PRD-016 added; both Draft. See FRD CR-003..CR-005 | Not yet approved |
| 2026-12-16 | PRD-009, PRD-016 | Approved with FRD CR-004 and CR-005 | Project owner |
| 2026-12-16 | PRD-017 | Added as Draft (Telegram greeting and links into the site). See FRD CR-006 | Not yet approved |
| 2026-12-16 | PRD-017 | Approved with FRD CR-006 | Project owner |
