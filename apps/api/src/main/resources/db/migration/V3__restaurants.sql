-- SPEC-002 §4: restaurants, memberships, cuisines, opening hours, images, menus, audit events.
-- All timestamps are timestamptz in UTC; local opening times are stored with the restaurant's IANA zone.

CREATE TABLE restaurants (
    id             uuid PRIMARY KEY,
    slug           varchar(80)  NOT NULL,
    name           varchar(120) NOT NULL,
    description    varchar(2000),
    phone          varchar(20),
    website        varchar(200),
    price_level    smallint CHECK (price_level BETWEEN 1 AND 4),
    time_zone      varchar(64)  NOT NULL,
    address_line   varchar(200),
    locality       varchar(100),
    province       varchar(5) CHECK (province ~ '^KH-([1-9]|1[0-9]|2[0-5])$'),
    latitude       numeric(8, 6) CHECK (latitude BETWEEN -90 AND 90),
    longitude      numeric(9, 6) CHECK (longitude BETWEEN -180 AND 180),
    status         varchar(20)  NOT NULL
        CHECK (status IN ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED')),
    status_reason  varchar(500),
    approved_at    timestamptz,
    version        bigint       NOT NULL,
    created_at     timestamptz  NOT NULL,
    updated_at     timestamptz  NOT NULL,
    CONSTRAINT restaurants_coordinates_together CHECK ((latitude IS NULL) = (longitude IS NULL)),
    CONSTRAINT restaurants_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
CREATE UNIQUE INDEX restaurants_slug_key ON restaurants (lower(slug));
CREATE INDEX restaurants_status_approved_idx ON restaurants (status, approved_at);
CREATE INDEX restaurants_name_trgm_idx ON restaurants USING gin (lower(name) gin_trgm_ops);
CREATE INDEX restaurants_description_trgm_idx ON restaurants USING gin (lower(description) gin_trgm_ops);

CREATE TABLE restaurant_memberships (
    id             uuid PRIMARY KEY,
    user_id        uuid        NOT NULL REFERENCES users (id),
    restaurant_id  uuid        NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    role           varchar(20) NOT NULL CHECK (role = 'OWNER'),
    created_at     timestamptz NOT NULL,
    CONSTRAINT restaurant_memberships_user_restaurant_key UNIQUE (user_id, restaurant_id)
);
CREATE INDEX restaurant_memberships_restaurant_idx ON restaurant_memberships (restaurant_id);

CREATE TABLE cuisines (
    id       uuid PRIMARY KEY,
    slug     varchar(60) NOT NULL UNIQUE,
    name_en  varchar(60) NOT NULL,
    name_km  varchar(60) NOT NULL
);
CREATE UNIQUE INDEX cuisines_name_en_key ON cuisines (lower(name_en));
CREATE UNIQUE INDEX cuisines_name_km_key ON cuisines (lower(name_km));

CREATE TABLE restaurant_cuisines (
    restaurant_id  uuid NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    cuisine_id     uuid NOT NULL REFERENCES cuisines (id) ON DELETE RESTRICT,
    PRIMARY KEY (restaurant_id, cuisine_id)
);
CREATE INDEX restaurant_cuisines_cuisine_idx ON restaurant_cuisines (cuisine_id);

-- Weekly hours: local times in the restaurant's zone; closes_at < opens_at means the interval ends the next day.
CREATE TABLE opening_hours (
    restaurant_id  uuid     NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    day_of_week    smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    opens_at       time     NOT NULL,
    closes_at      time     NOT NULL,
    CHECK (opens_at <> closes_at)
);
CREATE INDEX opening_hours_restaurant_idx ON opening_hours (restaurant_id);

CREATE TABLE opening_exceptions (
    id             uuid PRIMARY KEY,
    restaurant_id  uuid    NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    local_date     date    NOT NULL,
    closed         boolean NOT NULL,
    note           varchar(100),
    CONSTRAINT opening_exceptions_restaurant_date_key UNIQUE (restaurant_id, local_date)
);

CREATE TABLE opening_exception_intervals (
    exception_id  uuid NOT NULL REFERENCES opening_exceptions (id) ON DELETE CASCADE,
    opens_at      time NOT NULL,
    closes_at     time NOT NULL,
    CHECK (opens_at <> closes_at)
);
CREATE INDEX opening_exception_intervals_exception_idx ON opening_exception_intervals (exception_id);

CREATE TABLE restaurant_images (
    id             uuid PRIMARY KEY,
    restaurant_id  uuid         NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    storage_key    varchar(64)  NOT NULL UNIQUE,
    content_type   varchar(20)  NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
    byte_size      integer      NOT NULL CHECK (byte_size BETWEEN 1 AND 5242880),
    alt_text       varchar(200) NOT NULL,
    position       integer      NOT NULL,
    is_cover       boolean      NOT NULL,
    created_at     timestamptz  NOT NULL
);
CREATE INDEX restaurant_images_restaurant_idx ON restaurant_images (restaurant_id, position);
CREATE UNIQUE INDEX restaurant_images_one_cover ON restaurant_images (restaurant_id) WHERE is_cover;

CREATE TABLE menu_sections (
    id             uuid PRIMARY KEY,
    restaurant_id  uuid        NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    name           varchar(80) NOT NULL,
    description    varchar(300),
    position       integer     NOT NULL,
    visible        boolean     NOT NULL
);
CREATE INDEX menu_sections_restaurant_idx ON menu_sections (restaurant_id, position);

CREATE TABLE menu_items (
    id              uuid PRIMARY KEY,
    restaurant_id   uuid           NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    section_id      uuid           NOT NULL REFERENCES menu_sections (id) ON DELETE CASCADE,
    name            varchar(120)   NOT NULL,
    description     varchar(500),
    price_amount    numeric(10, 2) NOT NULL CHECK (price_amount >= 0),
    price_currency  varchar(3)     NOT NULL CHECK (price_currency = 'USD'),
    position        integer        NOT NULL,
    visible         boolean        NOT NULL
);
CREATE INDEX menu_items_section_idx ON menu_items (section_id, position);
CREATE INDEX menu_items_restaurant_idx ON menu_items (restaurant_id);

-- NFR-008: append-only. restaurant_id has no FK so audit history never blocks a future restaurant deletion.
CREATE TABLE audit_events (
    id             uuid PRIMARY KEY,
    occurred_at    timestamptz NOT NULL,
    actor_user_id  uuid        NOT NULL REFERENCES users (id),
    actor_role     varchar(20) NOT NULL,
    action         varchar(40) NOT NULL,
    target_type    varchar(30) NOT NULL,
    target_id      uuid        NOT NULL,
    restaurant_id  uuid,
    details        jsonb       NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX audit_events_restaurant_idx ON audit_events (restaurant_id, occurred_at DESC);
CREATE INDEX audit_events_occurred_idx ON audit_events (occurred_at DESC);

CREATE FUNCTION audit_events_append_only() RETURNS trigger
    LANGUAGE plpgsql AS
$$
BEGIN
    RAISE EXCEPTION 'audit_events is append-only';
END;
$$;

CREATE TRIGGER audit_events_no_update_or_delete
    BEFORE UPDATE OR DELETE ON audit_events
    FOR EACH ROW EXECUTE FUNCTION audit_events_append_only();
