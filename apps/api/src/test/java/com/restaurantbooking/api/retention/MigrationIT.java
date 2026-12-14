package com.restaurantbooking.api.retention;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.DriverManager;
import java.sql.SQLException;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** TC-214: a database with data at V5 upgrades to V6 and keeps it. */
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
	}
}
