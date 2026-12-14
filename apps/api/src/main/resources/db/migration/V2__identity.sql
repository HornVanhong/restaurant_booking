-- SPEC-001: user accounts and refresh-token sessions (FR-001, FR-019, FR-025, NFR-004).

CREATE TABLE users (
    id               uuid         PRIMARY KEY,
    email            varchar(254) NOT NULL,
    password_hash    varchar(100) NOT NULL,
    display_name     varchar(100) NOT NULL,
    phone            varchar(20),
    role             varchar(20)  NOT NULL,
    status           varchar(20)  NOT NULL,
    preferred_locale varchar(5)   NOT NULL DEFAULT 'en',
    created_at       timestamptz  NOT NULL,
    updated_at       timestamptz  NOT NULL,
    version          bigint       NOT NULL DEFAULT 0,
    CONSTRAINT users_email_key UNIQUE (email),
    CONSTRAINT users_email_normalized CHECK (email = lower(btrim(email))),
    CONSTRAINT users_role_check CHECK (role IN ('CUSTOMER', 'RESTAURANT_OWNER', 'ADMIN')),
    CONSTRAINT users_status_check CHECK (status IN ('ACTIVE', 'SUSPENDED')),
    CONSTRAINT users_locale_check CHECK (preferred_locale IN ('en', 'km'))
);

-- Only the SHA-256 hex digest of a refresh token is stored, never the token itself.
CREATE TABLE refresh_tokens (
    id         uuid        PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id),
    family_id  uuid        NOT NULL,
    token_hash varchar(64) NOT NULL,
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    used_at    timestamptz,
    revoked_at timestamptz,
    CONSTRAINT refresh_tokens_token_hash_key UNIQUE (token_hash)
);

CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);
