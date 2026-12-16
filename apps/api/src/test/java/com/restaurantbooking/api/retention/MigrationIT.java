package com.restaurantbooking.api.retention;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.DriverManager;
import java.sql.SQLException;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** TC-214: a database with data at V5 upgrades to V6 and keeps it. TC-232: V6 to V7 (FR-034) and TC-258: V7 to V8 (SPEC-011) likewise. */
@Testcontainers
class MigrationIT {

	@Container
	private static final PostgreSQLContainer DB = new PostgreSQLContainer("postgres:18-alpine");

	private Flyway flyway(String target) {
		return Flyway.configure().dataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword())
				.target(MigrationVersion.fromVersion(target)).load();
	}

	private String dump(String sql) throws SQLException {
		try (var c = DriverManager.getConnection(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword());
				var rows = c.createStatement().executeQuery(sql)) {
			rows.next();
			return rows.getString(1);
		}
	}

	@Test
	void upgradesExistingData() throws SQLException {
		flyway("5").migrate();
		try (var c = DriverManager.getConnection(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword())) {
			c.createStatement().execute("""
					INSERT INTO users (id, email, password_hash, display_name, role, status, created_at, updated_at)
					VALUES ('00000000-0000-0000-0000-000000000001', 'a@example.com', '!', 'A', 'ADMIN', 'SUSPENDED',
					        now(), now());
					INSERT INTO audit_events (id, occurred_at, actor_user_id, actor_role, action, target_type, target_id)
					VALUES ('00000000-0000-0000-0000-000000000002', now() - interval '3 years',
					        '00000000-0000-0000-0000-000000000001', 'ADMIN', 'ADMIN_CREATED', 'USER',
					        '00000000-0000-0000-0000-000000000001');
					""");
		}
		String users = "SELECT string_agg(u::text, ',') FROM users u";
		String events = "SELECT string_agg(e::text, ',') FROM audit_events e";
		String before = dump(users) + dump(events);

		assertThat(flyway("6").migrate().migrationsExecuted).isEqualTo(1);

		assertThat(dump(users) + dump(events)).isEqualTo(before);

		// TC-232: a reservation made online before V7 keeps its customer and becomes an ONLINE booking.
		try (var c = DriverManager.getConnection(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword())) {
			c.createStatement().execute("""
					INSERT INTO users (id, email, password_hash, display_name, role, status, created_at, updated_at)
					VALUES ('00000000-0000-0000-0000-000000000011', 'c@example.com', '!', 'C', 'CUSTOMER', 'ACTIVE',
					        now(), now()),
					       ('00000000-0000-0000-0000-000000000012', 'o@example.com', '!', 'O', 'RESTAURANT_OWNER',
					        'ACTIVE', now(), now());
					INSERT INTO restaurants (id, slug, name, time_zone, status, version, created_at, updated_at)
					VALUES ('00000000-0000-0000-0000-000000000021', 'r', 'R', 'Asia/Phnom_Penh', 'APPROVED', 0, now(),
					        now());
					INSERT INTO dining_tables (id, restaurant_id, label, min_capacity, capacity, active, version,
					                           created_at, updated_at)
					VALUES ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000021', 'T1', 1, 4,
					        true, 0, now(), now());
					INSERT INTO reservations (id, reference, restaurant_id, table_id, customer_user_id, party_size,
					                          starts_at, ends_at, blocked_until, time_zone, status, guest_name, version,
					                          created_at, updated_at)
					VALUES ('00000000-0000-0000-0000-000000000041', 'ABCD2345', '00000000-0000-0000-0000-000000000021',
					        '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000011', 2,
					        now() + interval '1 day', now() + interval '1 day 90 minutes',
					        now() + interval '1 day 90 minutes', 'Asia/Phnom_Penh', 'CONFIRMED', 'C', 0, now(), now());
					""");
		}
		String reservations = "SELECT string_agg(r::text, ',') FROM reservations r";
		String beforeV7 = dump(reservations);

		assertThat(flyway("7").migrate().migrationsExecuted).isEqualTo(1);

		assertThat(dump("SELECT source || ' ' || customer_user_id || ' ' || coalesce(created_by_user_id::text, '-') "
				+ "FROM reservations")).isEqualTo("ONLINE 00000000-0000-0000-0000-000000000011 -");
		assertThat(dump(reservations)).startsWith(beforeV7.substring(0, beforeV7.length() - 1));
		try (var c = DriverManager.getConnection(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword())) {
			String insert = """
					INSERT INTO reservations (id, reference, restaurant_id, table_id, customer_user_id, party_size,
					                          starts_at, ends_at, blocked_until, time_zone, status, guest_name, source,
					                          created_by_user_id, version, created_at, updated_at)
					VALUES (gen_random_uuid(), 'WXYZ2345', '00000000-0000-0000-0000-000000000021',
					        '00000000-0000-0000-0000-000000000031', %s, 2, now() + interval '3 days',
					        now() + interval '3 days 90 minutes', now() + interval '3 days 90 minutes',
					        'Asia/Phnom_Penh', 'CONFIRMED', 'G', '%s', %s, 0, now(), now())
					""";
			// An online booking without a customer, and an owner booking with one, are both refused.
			assertThatThrownBy(() -> c.createStatement().execute(insert.formatted("NULL", "ONLINE", "NULL")))
					.hasMessageContaining("reservations_source_");
			assertThatThrownBy(() -> c.createStatement().execute(insert.formatted(
					"'00000000-0000-0000-0000-000000000011'", "PHONE", "'00000000-0000-0000-0000-000000000012'")))
					.hasMessageContaining("reservations_source_");
			c.createStatement().execute(insert.formatted("NULL", "WALK_IN", "'00000000-0000-0000-0000-000000000012'"));
		}

		// TC-258: V8 adds the Telegram tables and changes no existing row.
		String everything = "SELECT (" + users + ") || (" + reservations + ")";
		String beforeV8 = dump(everything);

		assertThat(flyway("8").migrate().migrationsExecuted).isEqualTo(1);

		assertThat(dump(everything)).isEqualTo(beforeV8);
		assertThat(dump("SELECT update_offset::text FROM telegram_poll_state")).isEqualTo("0");
		assertThat(dump("SELECT count(*)::text FROM telegram_chats")).isEqualTo("0");
	}
}
