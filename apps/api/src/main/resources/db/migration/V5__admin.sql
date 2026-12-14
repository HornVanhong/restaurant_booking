-- SPEC-006 §4: password reset links (FR-029) and the platform-wide reservation list (FR-026).

CREATE TABLE password_reset_tokens (
    id                 uuid        PRIMARY KEY,
    user_id            uuid        NOT NULL REFERENCES users (id),
    token_hash         varchar(64) NOT NULL,
    created_at         timestamptz NOT NULL,
    expires_at         timestamptz NOT NULL,
    used_at            timestamptz,
    revoked_at         timestamptz,
    created_by_user_id uuid        NOT NULL REFERENCES users (id),
    CONSTRAINT password_reset_tokens_token_hash_key UNIQUE (token_hash)
);

CREATE INDEX password_reset_tokens_user_idx ON password_reset_tokens (user_id);

CREATE INDEX reservations_starts_idx ON reservations (starts_at);
