-- TC-182: fails unless the dataset is the one NFR-007 is measured on.
DO $$
DECLARE
    actual text;
BEGIN
    SELECT concat_ws(' ',
        (SELECT count(*) FROM restaurants WHERE status = 'APPROVED'),
        (SELECT count(DISTINCT restaurant_id) FROM opening_hours),
        (SELECT count(*) FROM dining_tables WHERE active),
        (SELECT count(DISTINCT restaurant_id) FROM menu_items),
        (SELECT count(*) FROM reservations WHERE status = 'CONFIRMED' AND starts_at > now()))
    INTO actual;
    IF actual <> '200 200 2000 200 84000' THEN
        RAISE EXCEPTION 'dataset is wrong: restaurants, with hours, tables, with menu, future reservations = %', actual;
    END IF;
    RAISE NOTICE 'dataset: restaurants, with hours, tables, with menu, future reservations = %', actual;
END $$;
