# Product Requirements Document (PRD)

> **Project:** Restaurant Booking Platform
> **Owner:** To be assigned
> **Status:** Draft
> **Last Updated:** 2026-12-14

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
- **Status:** Draft

### PRD-002: Restaurant discovery
- **Links:** BR-001
- **Story:** As a customer, I want to browse and search restaurants so that I can find a place to dine.
- **Priority:** Must
- **Acceptance (high level):** Customers can browse active/public restaurants and use the agreed search and filter fields.
- **Status:** Draft

### PRD-003: Restaurant details and menu
- **Links:** BR-001
- **Story:** As a customer, I want to view a restaurant's details, photos, opening hours, location, and menu so that I can decide whether to book.
- **Priority:** Should
- **Acceptance (high level):** Public restaurant pages show only published information and clearly indicate unavailable or incomplete details. Menu display is informational; ordering is not supported.
- **Status:** Draft

### PRD-004: Reservation availability
- **Links:** BR-002
- **Story:** As a customer, I want to see available reservation times for a date and party size so that I can choose a suitable slot.
- **Priority:** Must
- **Acceptance (high level):** Availability reflects restaurant hours, configured booking rules, party size, and existing reservations.
- **Status:** Draft

### PRD-005: Create and manage reservations
- **Links:** BR-002, BR-005
- **Story:** As a customer, I want to create, view, and cancel my reservations so that I can plan my visit.
- **Priority:** Must
- **Acceptance (high level):** A reservation is confirmed only after the server revalidates availability; customers can access only their own reservations; cancellation follows the published policy.
- **Status:** Draft

### PRD-006: Restaurant operations
- **Links:** BR-003
- **Story:** As a restaurant owner or manager, I want to manage my assigned restaurant profile, opening hours, tables, and reservation settings so that online availability is accurate.
- **Priority:** Must
- **Acceptance (high level):** Owners can manage only restaurants assigned to them; changes are validated and reflected in future availability.
- **Status:** Draft

### PRD-007: Reservation management for restaurant staff
- **Links:** BR-003
- **Story:** As restaurant staff, I want to view and update reservations for my restaurant so that I can manage service.
- **Priority:** Must
- **Acceptance (high level):** Staff can view reservations for authorized restaurants and perform only permitted status transitions.
- **Status:** Draft

### PRD-008: Platform administration
- **Links:** BR-004, BR-005
- **Story:** As a platform administrator, I want to manage users, restaurant listings, and access so that the platform operates safely.
- **Priority:** Must
- **Acceptance (high level):** Admin-only operations are protected and audited; admin permissions are distinct from restaurant-owner permissions.
- **Status:** Draft

### PRD-009: Booking notifications
- **Links:** BR-002
- **Story:** As a customer or restaurant operator, I want to receive booking updates so that the relevant people know when a reservation is created or changed.
- **Priority:** Could
- **Acceptance (high level):** If enabled for MVP, notifications are sent for agreed events and failures are observable without undoing a successful booking.
- **Status:** Draft

### PRD-010: Reviews and ratings
- **Links:** BR-001
- **Story:** As a customer, I want to leave feedback after dining so that other customers can make informed choices.
- **Priority:** Could
- **Acceptance (high level):** Review eligibility, moderation, and rating rules are defined before implementation.
- **Status:** Draft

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
| MVP | PRD-001 through PRD-008 | TBD after requirements approval |
| Post-MVP | PRD-009, PRD-010 | TBD |

## 5. Non-Goals

- Online payment, deposits, refunds, and payment processing.
- Food ordering, delivery, and POS integration.
- Native mobile apps.
- Loyalty, coupons, and gift cards.
- AI recommendations.

## 6. Open Questions / Change Requests

- [ ] PRD-Q-001: Confirm whether customers may reserve as guests or must create an account.
- [ ] PRD-Q-002: Confirm restaurant owner onboarding and approval flow.
- [ ] PRD-Q-003: Confirm table assignment versus capacity-based availability.
- [ ] PRD-Q-004: Confirm exact reservation statuses and who may transition each status.
- [ ] PRD-Q-005: Confirm whether menu management is part of MVP or display-only seeded content.
- [ ] PRD-Q-006: Confirm review eligibility and moderation policy.

## 7. Change Log

| Date | ID | Change | Approved by |
|---|---|---|---|
| 2026-12-14 | PRD-BASE | Initial draft | Pending |
