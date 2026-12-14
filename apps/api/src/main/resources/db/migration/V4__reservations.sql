-- SPEC-003 §4: booking settings, dining tables and reservations.
-- Instants are timestamptz (UTC); each reservation keeps the IANA zone it was booked in.

-- Booking rules (FR-008, D-002). Existing restaurants get the D-002 defaults.
ALTER TABLE restaurants
    ADD COLUMN slot_interval_minutes smallint NOT NULL DEFAULT 15
        CONSTRAINT restaurants_slot_interval_check CHECK (slot_interval_minutes IN (15, 30, 60)),
    ADD COLUMN duration_minutes smallint NOT NULL DEFAULT 90
        CONSTRAINT restaurants_duration_check CHECK (duration_minutes BETWEEN 30 AND 360 AND duration_minutes % 15 = 0),
    ADD COLUMN buffer_minutes smallint NOT NULL DEFAULT 0
        CONSTRAINT restaurants_buffer_check CHECK (buffer_minutes BETWEEN 0 AND 120 AND buffer_minutes % 5 = 0),
    ADD COLUMN horizon_days smallint NOT NULL DEFAULT 60
        CONSTRAINT restaurants_horizon_check CHECK (horizon_days BETWEEN 1 AND 365),
    ADD COLUMN min_lead_minutes integer NOT NULL DEFAULT 60
        CONSTRAINT restaurants_min_lead_check CHECK (min_lead_minutes BETWEEN 0 AND 10080),
    ADD COLUMN party_size_min smallint NOT NULL DEFAULT 1
        CONSTRAINT restaurants_party_size_min_check CHECK (party_size_min BETWEEN 1 AND 50),
    ADD COLUMN party_size_max smallint NOT NULL DEFAULT 20
        CONSTRAINT restaurants_party_size_max_check CHECK (party_size_max BETWEEN 1 AND 50),
    ADD COLUMN customer_cancel_cutoff_minutes integer NOT NULL DEFAULT 120
        CONSTRAINT restaurants_cancel_cutoff_check CHECK (customer_cancel_cutoff_minutes BETWEEN 0 AND 10080),
    ADD CONSTRAINT restaurants_party_size_range CHECK (party_size_min <= party_size_max);

-- Dining tables (FR-009, D-001).
CREATE TABLE dining_tables (
    id             uuid PRIMARY KEY,
    restaurant_id  uuid        NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    label          varchar(20) NOT NULL,
    min_capacity   smallint    NOT NULL,
    capacity       smallint    NOT NULL,
    area           varchar(50),
    active         boolean     NOT NULL,
    version        bigint      NOT NULL,
    created_at     timestamptz NOT NULL,
    updated_at     timestamptz NOT NULL,
    CONSTRAINT dining_tables_capacity_check CHECK (min_capacity >= 1 AND min_capacity <= capacity AND capacity <= 50),
    CONSTRAINT dining_tables_id_restaurant_key UNIQUE (id, restaurant_id)
);
CREATE UNIQUE INDEX dining_tables_label_key ON dining_tables (restaurant_id, lower(label));

-- Reservations (FR-011..FR-014, D-005, D-006).
CREATE TABLE reservations (
    id                         uuid PRIMARY KEY,
    reference                  char(8)      NOT NULL,
    restaurant_id              uuid         NOT NULL REFERENCES restaurants (id),
    table_id                   uuid         NOT NULL,
    customer_user_id           uuid         NOT NULL REFERENCES users (id),
    party_size                 smallint     NOT NULL CHECK (party_size BETWEEN 1 AND 50),
    starts_at                  timestamptz  NOT NULL,
    ends_at                    timestamptz  NOT NULL,
    blocked_until              timestamptz  NOT NULL,
    time_zone                  varchar(64)  NOT NULL,
    status                     varchar(12)  NOT NULL
        CHECK (status IN ('CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW')),
    guest_name                 varchar(100) NOT NULL,
    -- Nullable: the customer's profile phone is optional (SPEC-001), so a booking may have no phone.
    guest_phone                varchar(20),
    notes                      varchar(500),
    idempotency_key            varchar(100),
    request_hash               char(64),
    cancelled_by               varchar(12) CHECK (cancelled_by IN ('CUSTOMER', 'RESTAURANT', 'ADMIN')),
    cancellation_reason        varchar(500),
    status_changed_at          timestamptz,
    status_changed_by_user_id  uuid REFERENCES users (id),
    version                    bigint       NOT NULL,
    created_at                 timestamptz  NOT NULL,
    updated_at                 timestamptz  NOT NULL,
    CONSTRAINT reservations_reference_key UNIQUE (reference),
    -- The table must belong to the reservation's restaurant; tables with reservations cannot be deleted.
    CONSTRAINT reservations_table_fkey FOREIGN KEY (table_id, restaurant_id)
        REFERENCES dining_tables (id, restaurant_id) ON DELETE RESTRICT,
    CONSTRAINT reservations_times_check CHECK (ends_at > starts_at AND blocked_until >= ends_at),
    CONSTRAINT reservations_cancellation_consistency CHECK ((status = 'CANCELLED') = (cancelled_by IS NOT NULL)),
    CONSTRAINT reservations_idempotency_pair CHECK ((idempotency_key IS NULL) = (request_hash IS NULL)),
    -- NFR-002: no table is ever allocated twice for overlapping periods. Half-open ranges: back-to-back is allowed.
    CONSTRAINT reservations_no_overlap EXCLUDE USING gist (
        table_id WITH =,
        tstzrange(starts_at, blocked_until, '[)') WITH &&
    ) WHERE (status <> 'CANCELLED')
);
CREATE UNIQUE INDEX reservations_customer_idempotency_key ON reservations (customer_user_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;
CREATE INDEX reservations_restaurant_starts_idx ON reservations (restaurant_id, starts_at);
CREATE INDEX reservations_customer_starts_idx ON reservations (customer_user_id, starts_at);
