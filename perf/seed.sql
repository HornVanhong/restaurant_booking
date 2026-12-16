-- Load-test dataset (SPEC-007 §2.1, TC-182): 200 approved restaurants, each with weekly hours, 10 tables and a small
-- menu, and 30 confirmed reservations per restaurant per day for the next 14 days (84,000). Repeatable on an empty
-- database. Only for the perf stack: every account has an unusable password.
BEGIN;

CREATE FUNCTION perf_id(kind text, n bigint) RETURNS uuid
    LANGUAGE sql IMMUTABLE AS $$ SELECT md5(kind || n)::uuid $$;

INSERT INTO users (id, email, password_hash, display_name, role, status, created_at, updated_at)
SELECT perf_id(kind, n), kind || n || '@perf.invalid', '!', 'Perf ' || kind || ' ' || n, role, 'ACTIVE', now(), now()
FROM (SELECT 'owner' AS kind, 'RESTAURANT_OWNER' AS role, n FROM generate_series(1, 200) n
      UNION ALL SELECT 'guest', 'CUSTOMER', n FROM generate_series(1, 2000) n) people;

INSERT INTO cuisines (id, slug, name_en, name_km)
SELECT perf_id('cuisine', n), 'perf-cuisine-' || n, 'Perf cuisine ' || n, 'ម្ហូបសាកល្បង ' || n
FROM generate_series(1, 10) n;

INSERT INTO restaurants (id, slug, name, description, phone, price_level, time_zone, address_line, locality, province,
                         status, approved_at, version, created_at, updated_at)
SELECT perf_id('restaurant', n), 'perf-restaurant-' || n,
       (ARRAY['Noodle', 'Garden', 'River', 'Lotus', 'Spice', 'Rice', 'Mango', 'Palm'])[n % 8 + 1] || ' House ' || n,
       'Khmer and Asian dishes cooked to order, with a quiet terrace and a private room for groups. Table ' || n,
       '+85512345678', n % 4 + 1, 'Asia/Phnom_Penh', n || ' Street 240', 'Daun Penh',
       (ARRAY['KH-12', 'KH-12', 'KH-12', 'KH-17', 'KH-18', 'KH-3', 'KH-7'])[n % 7 + 1],
       'APPROVED', now() - n * interval '1 hour', 0, now(), now()
FROM generate_series(1, 200) n;

INSERT INTO restaurant_memberships (id, user_id, restaurant_id, role, created_at)
SELECT perf_id('membership', n), perf_id('owner', n), perf_id('restaurant', n), 'OWNER', now()
FROM generate_series(1, 200) n;

INSERT INTO restaurant_cuisines (restaurant_id, cuisine_id)
SELECT perf_id('restaurant', n), perf_id('cuisine', c)
FROM generate_series(1, 200) n, LATERAL (VALUES (n % 10 + 1), ((n + 3) % 10 + 1)) AS v(c);

INSERT INTO opening_hours (restaurant_id, day_of_week, opens_at, closes_at)
SELECT perf_id('restaurant', n), d, '10:00', '22:00' FROM generate_series(1, 200) n, generate_series(1, 7) d;

INSERT INTO menu_sections (id, restaurant_id, name, position, visible)
SELECT perf_id('section', n), perf_id('restaurant', n), 'Mains', 0, true FROM generate_series(1, 200) n;

INSERT INTO menu_items (id, restaurant_id, section_id, name, price_amount, price_currency, position, visible)
SELECT perf_id('item', n * 100 + i), perf_id('restaurant', n), perf_id('section', n), 'Dish ' || i, 3 + i, 'USD', i, true
FROM generate_series(1, 200) n, generate_series(1, 8) i;

INSERT INTO dining_tables (id, restaurant_id, label, min_capacity, capacity, active, version, created_at, updated_at)
SELECT perf_id('table', n * 100 + t), perf_id('restaurant', n), 'T' || t, 1,
       (ARRAY[2, 2, 2, 4, 4, 4, 4, 6, 6, 8])[t], true, 0, now(), now()
FROM generate_series(1, 200) n, generate_series(1, 10) t;

-- Three sittings per table per day, in the restaurant's own time.
INSERT INTO reservations (id, reference, restaurant_id, table_id, customer_user_id, party_size, starts_at, ends_at,
                          blocked_until, time_zone, status, guest_name, version, created_at, updated_at)
SELECT perf_id('reservation', row), 'P' || lpad(row::text, 7, '0'), perf_id('restaurant', n),
       perf_id('table', n * 100 + t), perf_id('guest', row % 2000 + 1), 2, starts, starts + interval '90 minutes',
       starts + interval '90 minutes', 'Asia/Phnom_Penh', 'CONFIRMED', 'Perf guest', 0, now(), now()
FROM (SELECT row_number() OVER () AS row, n, t,
             (((now() AT TIME ZONE 'Asia/Phnom_Penh')::date + d) + sitting) AT TIME ZONE 'Asia/Phnom_Penh' AS starts
      FROM generate_series(1, 200) n, generate_series(1, 10) t, generate_series(1, 14) d,
           unnest(ARRAY[time '11:00', time '13:00', time '18:30']) sitting) seats;

-- TC-256: one Telegram chat per restaurant, so every booking also queues an alert (sent to the stub Telegram).
INSERT INTO telegram_chats (id, restaurant_id, chat_id, chat_type, locale, linked_by_user_id, linked_at)
SELECT perf_id('chat', n), perf_id('restaurant', n), 1000000 + n, 'private', 'en', perf_id('owner', n), now()
FROM generate_series(1, 200) n;

DROP FUNCTION perf_id(text, bigint);
COMMIT;

ANALYZE;
