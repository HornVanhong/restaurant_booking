package com.restaurantbooking.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class FlywayMigrationIT {

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void allMigrationsAppliedSuccessfully() {
		Integer failed = jdbc.queryForObject(
				"SELECT count(*) FROM flyway_schema_history WHERE NOT success", Integer.class);
		Integer applied = jdbc.queryForObject(
				"SELECT count(*) FROM flyway_schema_history WHERE success AND version IS NOT NULL", Integer.class);

		assertThat(failed).isZero();
		assertThat(applied).isGreaterThanOrEqualTo(1);
	}

	@Test
	void requiredPostgresExtensionsAreInstalled() {
		List<String> extensions = jdbc.queryForList("SELECT extname FROM pg_extension", String.class);

		assertThat(extensions).contains("btree_gist", "pg_trgm");
	}

	@Test
	void databaseSessionUsesUtc() {
		String zone = jdbc.queryForObject("SELECT current_setting('TimeZone')", String.class);

		assertThat(zone).isIn("UTC", "Etc/UTC");
	}

}
