package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.SQLException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class ReservationConstraintIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-082
	void theDatabaseRejectsOverlappingAllocationOnItsOwn() {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue();
		UUID table = bk.table(v, "T", 1, 4);
		Venue other = bk.venue();
		UUID otherTable = bk.table(other, "O", 1, 4);
		TestApi.Session c = bk.fx().customer();
		Instant start = Instant.now().plus(10, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);

		bk.seed(v, table, c, start, 90, "CONFIRMED");
		assertThatThrownBy(() -> bk.seed(v, table, c, start.plus(30, ChronoUnit.MINUTES), 90, "CONFIRMED"))
				.satisfies(ex -> assertThat(sqlState(ex)).isEqualTo("23P01"));
		assertThatThrownBy(() -> bk.seed(v, table, c, start.minus(89, ChronoUnit.MINUTES), 90, "COMPLETED"))
				.satisfies(ex -> assertThat(sqlState(ex)).isEqualTo("23P01"));

		bk.seed(v, table, c, start.plus(90, ChronoUnit.MINUTES), 90, "CONFIRMED"); // adjacent: [) ranges
		UUID cancelled = bk.seed(v, table, c, start.plus(15, ChronoUnit.MINUTES), 90, "CANCELLED");
		assertThatThrownBy(() -> jdbc.update("UPDATE reservations SET status = 'CONFIRMED', cancelled_by = NULL "
				+ "WHERE id = ?", cancelled)).satisfies(ex -> assertThat(sqlState(ex)).isEqualTo("23P01"));

		// A table of another restaurant cannot be referenced (composite foreign key).
		assertThatThrownBy(() -> bk.seed(v, otherTable, c, start.plus(5, ChronoUnit.DAYS), 90, "CONFIRMED"))
				.satisfies(ex -> assertThat(sqlState(ex)).isEqualTo("23503"));
	}

	private static String sqlState(Throwable ex) {
		return NestedExceptionUtils.getMostSpecificCause(ex) instanceof SQLException sql ? sql.getSQLState() : null;
	}
}
