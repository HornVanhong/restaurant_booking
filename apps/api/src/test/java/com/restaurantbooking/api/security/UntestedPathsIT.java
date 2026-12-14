package com.restaurantbooking.api.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

/** Authorization, booking and session paths the coverage review found without a test (SPEC-007 §2.7). */
@IntegrationTest
class UntestedPathsIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Bookings bookings;
	private Restaurants fx;

	@BeforeEach
	void setUp() {
		bookings = new Bookings(client, jdbc);
		fx = bookings.fx();
	}

	@Test // FR-010: a special date with its own hours replaces the weekly hours
	void availabilityFollowsSpecialOpeningHours() {
		var venue = bookings.venue(4);
		LocalDate date = Bookings.date(venue, 8);
		fx.put(venue.owner(), venue.ownerBase() + "/hours/exceptions/" + date,
				Map.of("closed", false, "intervals", List.of(Map.of("opens", "17:00", "closes", "19:00")))).expectStatus()
				.isOk();

		assertThat(bookings.availableTimes(venue, date, 2)).containsExactly("17:00", "17:15", "17:30");
	}

	@Test // NFR-005: booking and cancellation input limits
	void bookingInputsAreChecked() {
		var venue = bookings.venue(4);
		TestApi.Session customer = fx.customer();
		LocalDate date = Bookings.date(venue, 5);
		bookings.book(customer, venue, date + "T12:00:30+07:00", 2).expectStatus().isBadRequest();

		UUID id = bookings.bookOk(customer, venue, Bookings.at(venue, date, "12:00"), 2);
		fx.post(customer, "/api/v1/me/reservations/" + id + "/cancel", Map.of("reason", "x".repeat(501)))
				.expectStatus().isBadRequest();
		fx.post(venue.owner(), venue.ownerBase() + "/reservations/" + id + "/cancel",
				Map.of("reason", "x".repeat(501))).expectStatus().isBadRequest();
		assertThat(bookings.status(id)).isEqualTo("CONFIRMED");
	}

	@Test // FR-009, FR-008: table and booking-rule validation
	void tableAndRuleInputsAreChecked() {
		var venue = bookings.venue(4);
		String tables = venue.ownerBase() + "/tables";
		UUID table = bookings.table(venue, "B1", 1, 2);
		fx.post(venue.owner(), tables, Map.of("minCapacity", 1, "capacity", 2)).expectStatus().isBadRequest();
		fx.post(venue.owner(), tables, Map.of("label", "B2", "minCapacity", 0, "capacity", 2)).expectStatus()
				.isBadRequest();
		for (String field : new String[] { "capacity", "active" }) {
			Map<String, Object> patch = new HashMap<>();
			patch.put(field, null);
			fx.patch(venue.owner(), tables + "/" + table, patch).expectStatus().isBadRequest();
		}
		fx.patch(venue.owner(), tables + "/" + table, Map.of("label", "T1")).expectStatus().isEqualTo(409);

		Map<String, Object> settings = Bookings.defaultSettings();
		settings.put("partySizeMin", 8);
		settings.put("partySizeMax", 2);
		fx.put(venue.owner(), venue.ownerBase() + "/booking-settings", settings).expectStatus().isBadRequest();
	}

	@Test // NFR-001: an access token outlives a change of role, the admin routes do not trust it
	void aFormerAdministratorIsRefusedAtOnce() {
		String email = TestApi.uniqueEmail();
		TestApi.Session account = fx.customer();
		jdbc.update("UPDATE users SET role = 'ADMIN', email = ? WHERE id = ?", email, account.userId());
		TestApi.Session admin = fx.api().login(email, TestApi.PASSWORD);
		fx.get(admin, "/api/v1/admin/users").expectStatus().isOk();

		jdbc.update("UPDATE users SET role = 'CUSTOMER' WHERE id = ?", account.userId());

		fx.get(admin, "/api/v1/admin/users").expectStatus().isForbidden();
	}

	@Test // FR-025: a refresh without a usable cookie
	void anEmptyRefreshCookieIsNotASession() {
		fx.api().refresh("").expectStatus().isUnauthorized();
		client.post().uri("/api/v1/auth/logout").header(TestApi.CSRF_HEADER, "1").exchange().expectStatus()
				.isNoContent();
	}
}
