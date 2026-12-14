-- btree_gist: lets the reservation-allocation exclusion constraint combine
--             equality on table id with range overlap (decision D-001, audit A-2).
-- pg_trgm:    trigram indexes for case-insensitive restaurant search (D-013).
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
