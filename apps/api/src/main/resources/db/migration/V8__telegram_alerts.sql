-- SPEC-011: Telegram booking alerts (FR-016, FR-035, NFR-016). Adds tables only; nothing existing changes.

-- A Telegram chat that receives a restaurant's booking alerts (at most 3 per restaurant, checked by the API).
CREATE TABLE telegram_chats (
    id                 uuid         PRIMARY KEY,
    restaurant_id      uuid         NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    chat_id            bigint       NOT NULL,
    chat_type          varchar(10)  NOT NULL CHECK (chat_type IN ('private', 'group', 'supergroup')),
    title              varchar(255),
    -- The language of the owner who linked the chat, fixed at link time (SPEC-011 §9.1 #6).
    locale             varchar(2)   NOT NULL CHECK (locale IN ('en', 'km')),
    linked_by_user_id  uuid         NOT NULL REFERENCES users (id),
    linked_at          timestamptz  NOT NULL,
    last_result        varchar(10)  CHECK (last_result IN ('SENT', 'FAILED')),
    last_result_at     timestamptz,
    last_error         varchar(200),
    CONSTRAINT telegram_chats_restaurant_chat_key UNIQUE (restaurant_id, chat_id)
);

-- One-time link codes; only the SHA-256 of a code is stored. Valid 15 minutes, used once.
CREATE TABLE telegram_link_codes (
    code_hash           bytea        PRIMARY KEY,
    restaurant_id       uuid         NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    created_by_user_id  uuid         NOT NULL REFERENCES users (id),
    created_at          timestamptz  NOT NULL,
    expires_at          timestamptz  NOT NULL,
    used_at             timestamptz,
    CONSTRAINT telegram_link_codes_expiry_check CHECK (expires_at > created_at)
);
CREATE INDEX telegram_link_codes_expires_idx ON telegram_link_codes (expires_at);

-- Outbox: written in the transaction of the reservation change, so only committed changes are sent (NFR-016).
CREATE TABLE notifications (
    id                uuid          PRIMARY KEY,
    restaurant_id     uuid          NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    telegram_chat_id  uuid          NOT NULL REFERENCES telegram_chats (id) ON DELETE CASCADE,
    reservation_id    uuid          NOT NULL REFERENCES reservations (id) ON DELETE CASCADE,
    event             varchar(24)   NOT NULL
        CHECK (event IN ('CREATED', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_ADMIN')),
    text              varchar(1000) NOT NULL,
    status            varchar(10)   NOT NULL CHECK (status IN ('PENDING', 'SENDING', 'SENT', 'FAILED')),
    attempts          smallint      NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    -- When PENDING: the next try. When SENDING: the end of the sender's lease.
    next_attempt_at   timestamptz   NOT NULL,
    last_error        varchar(200),
    created_at        timestamptz   NOT NULL,
    sent_at           timestamptz
);
CREATE INDEX notifications_due_idx ON notifications (next_attempt_at) WHERE status IN ('PENDING', 'SENDING');
CREATE INDEX notifications_created_idx ON notifications (created_at);
CREATE INDEX notifications_chat_idx ON notifications (telegram_chat_id);

-- The getUpdates offset, so a restart never handles an update twice.
CREATE TABLE telegram_poll_state (
    id             smallint PRIMARY KEY CHECK (id = 1),
    update_offset  bigint   NOT NULL
);
INSERT INTO telegram_poll_state (id, update_offset) VALUES (1, 0);
