-- Phone and walk-in bookings entered by the owner (FR-034, SPEC-010 §2.1). V4 is not edited.
-- Such a reservation has no customer account; it records its source and the owner who entered it.
-- The exclusion constraint reservations_no_overlap is unchanged: it already covers every non-cancelled row.

ALTER TABLE reservations ALTER COLUMN customer_user_id DROP NOT NULL;

-- Existing rows are online bookings. The default stays so that code which inserts online bookings without naming
-- the column keeps working; owner bookings always set it.
ALTER TABLE reservations ADD COLUMN source varchar(8) NOT NULL DEFAULT 'ONLINE'
    CHECK (source IN ('ONLINE', 'PHONE', 'WALK_IN'));

ALTER TABLE reservations ADD COLUMN created_by_user_id uuid REFERENCES users (id);

-- An online booking belongs to a customer; an owner booking has an author and no customer.
ALTER TABLE reservations ADD CONSTRAINT reservations_source_customer
    CHECK ((source = 'ONLINE') = (customer_user_id IS NOT NULL));
ALTER TABLE reservations ADD CONSTRAINT reservations_source_author
    CHECK ((source = 'ONLINE') = (created_by_user_id IS NULL));

-- Idempotency for owner bookings is scoped to the owner who entered them (SPEC-010 §2.2 step 7).
CREATE UNIQUE INDEX reservations_owner_idempotency_key ON reservations (created_by_user_id, idempotency_key)
    WHERE created_by_user_id IS NOT NULL AND idempotency_key IS NOT NULL;
