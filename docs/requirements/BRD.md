# Business Requirements Document (BRD)

> **Project:** Restaurant Booking Platform
> **Owner:** Project owner
> **Status:** Approved (2026-12-14)
> **Last Updated:** 2026-12-14

## 1. Background & Problem

Customers often need to contact restaurants individually to ask about table availability and make reservations. Restaurants may manage reservations through calls, messages, or disconnected records, making it difficult to maintain a current view of bookings and avoid conflicts. The proposed platform provides a shared discovery and reservation channel while allowing each restaurant to manage its own operations.

This problem statement is a project hypothesis and should be validated with intended customers and restaurant operators.

## 2. Objectives & Success Metrics

| ID | Objective | Metric | Initial target | Deadline |
|---|---|---|---|---|
| BR-001 | Let customers discover participating restaurants | A customer can find a restaurant using supported search and filters | Acceptance tests pass for agreed search scenarios | Before MVP release |
| BR-002 | Let customers submit and manage reservations | Reservation lifecycle completion rate in acceptance tests | All critical booking scenarios pass; no confirmed double-booking in concurrency tests | Before MVP release |
| BR-003 | Give restaurant operators control over their own booking operations | Owner can manage only assigned restaurant data | All owner authorization tests pass | Before MVP release |
| BR-004 | Give platform administrators platform-level oversight | Admin workflows and authorization coverage | All agreed admin scenarios pass | Before MVP release |
| BR-005 | Protect customer and restaurant data | Security and access-control test results | No unresolved critical/high findings at release review | Before MVP release |

Targets are proposed release gates, not measured performance claims.

## 3. Stakeholders

| Role | Name | Interest / Responsibility |
|---|---|---|
| Project owner | Project owner | Approves scope, priorities, and requirements |
| Customers | TBD | Discover restaurants and reserve tables |
| Restaurant owners / staff | TBD | Maintain restaurant information and manage reservations |
| Platform administrator | TBD | Manage platform users, restaurants, and operational issues |
| Development team | TBD | Design, implement, test, and maintain the platform |

## 4. Scope

**In scope (initial release):**
- Customer registration, sign-in, and profile management.
- Restaurant discovery, search, filters, and restaurant detail pages.
- Restaurant owner onboarding or administrator-managed restaurant creation (workflow to be confirmed).
- Restaurant profiles, opening hours, table inventory, and reservation settings.
- Availability lookup and table reservations.
- Customer reservation history and cancellation, subject to restaurant policy.
- Owner reservation management and platform administration.
- Basic email notifications, if an email provider is selected and configured.

**Out of scope (initial release):**
- Online payments, deposits, refunds, and payment-provider integration.
- Food delivery, takeaway ordering, and point-of-sale integration.
- Loyalty points, coupons, and gift cards.
- Native iOS/Android applications.
- Automated AI recommendations.
- Languages other than English and Khmer.

## 5. Constraints & Assumptions

- **Budget / time:** Not yet provided; release dates and hosting budget remain open.
- **Technical:** Proposed stack is Next.js + TypeScript, Java 21 + Spring Boot, PostgreSQL, and Flyway. Final versions must be selected and verified during setup.
- **Geography:** Cambodia is the initial market (owner brief, 2026-12-14). Restaurants store their own IANA time zone (default `Asia/Phnom_Penh`); do not hard-code Cambodia-specific tax, phone, or legal rules so further markets can be added.
- **Currency and language:** USD is the initial platform currency; monetary values carry an explicit currency code. English and Khmer are the target languages (owner brief, 2026-12-14).
- **Assumptions:** The platform is multi-tenant; owners can manage one or more assigned restaurants; customers can book without paying online.
- **Operations:** Email delivery, image storage, maps/geocoding, and production hosting providers are not selected.

## 6. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Concurrent requests create overlapping reservations | Medium | High | Transactional booking design, database constraints/locking strategy, concurrency tests |
| Restaurant owners access another restaurant's data | Medium | High | Server-side tenant authorization and negative authorization tests |
| Opening hours or daylight-saving/time-zone rules are misapplied | Medium | High | Store restaurant IANA time zone; test boundary and daylight-saving cases |
| Restaurant availability data is stale | Medium | Medium | Re-check availability during booking transaction and return clear conflicts |
| Scope expands before MVP is validated | High | Medium | MoSCoW priorities and owner-approved change requests |
| Email provider or image hosting is unavailable | Medium | Medium | Keep integrations behind interfaces; define fallback behaviour |

## 7. Open Questions / Change Requests

- [x] BR-Q-001: Which country/countries are in the first launch? **Answer (owner brief, 2026-12-14):** Cambodia.
- [x] BR-Q-002: Which languages and currencies are required at launch? **Answer (owner brief, 2026-12-14):** USD; English and Khmer "should be considered". Whether Khmer must be complete at MVP launch is tracked in `docs/PHASE-0-AUDIT.md` (D-012).
- [x] BR-Q-003: Can restaurant owners self-register, or must an administrator invite/approve them? **Brief (2026-12-14):** owners "register and manage their restaurants" and admins run a "restaurant approval workflow". **Answer (owner, 2026-12-14):** owners self-register; each restaurant is published only after admin approval (D-003).
- [x] BR-Q-004: Can one owner account manage multiple restaurant locations? **Answer (owner, 2026-12-14):** yes (D-003).
- [x] BR-Q-005: Are reservations assigned to specific tables, or to a capacity/area and assigned by staff? **Answer (owner, 2026-12-14):** the server assigns one specific table per reservation (D-001).
- [x] BR-Q-006: What reservation duration, grace period, cancellation cutoff, and no-show rules apply? **Answer (owner, 2026-12-14):** restaurant-configurable defaults (D-002, D-006); no-show marked by the owner after start time (D-005).
- [x] BR-Q-007: Is customer email verification required? Is phone verification required? **Answer (owner, 2026-12-14):** neither in MVP; no email provider (D-009).
- [x] BR-Q-008: Which notification channels are required for MVP (email only, or SMS/Telegram too)? **Answer (owner, 2026-12-14):** none in MVP (D-009); notifications are post-MVP (PRD-009).
- [x] BR-Q-009: What are the expected initial restaurant count and peak booking traffic? **Answer (owner, 2026-12-14):** size for 200 restaurants and 50 concurrent users (performance targets in FRD NFR-007).
- [x] BR-Q-010: What privacy, consumer-protection, and data-retention requirements apply in the launch jurisdiction? **Answer (owner, 2026-12-14):** retention and deletion rules accepted as recorded under FRD FR-Q-009; the owner will verify local legal compliance before launch.

## 8. Change Log

| Date | ID | Change | Approved by |
|---|---|---|---|
| 2026-12-14 | BR-BASE | Initial draft based on agreed project direction | Project owner |
| 2026-12-14 | BR-BASE | Recorded owner brief: Cambodia market, USD, English/Khmer | Project owner |
| 2026-12-14 | BR-001..BR-005 | Approved | Project owner |
