package com.restaurantbooking.api.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

/** FR-030 (TC-198..TC-202). */
@IntegrationTest
class AccountDeletionIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@LocalServerPort
	private int port;

	private Bookings bookings;
	private Restaurants fx;

	@BeforeEach
	void setUp() {
		bookings = new Bookings(client, jdbc);
		fx = bookings.fx();
	}

	private RestTestClient.ResponseSpec delete(TestApi.Session actor, UUID userId) {
		return fx.post(actor, "/api/v1/admin/users/" + userId + "/delete", null);
	}

	private Map<String, Object> user(UUID id) {
		return jdbc.queryForMap("SELECT email, display_name, phone, status FROM users WHERE id = ?", id);
	}

	private Map<String, Object> reservation(UUID id) {
		return jdbc.queryForMap("SELECT status, cancelled_by, guest_name, guest_phone, notes, cancellation_reason, "
				+ "idempotency_key, request_hash FROM reservations WHERE id = ?", id);
	}

	private int count(String sql, Object... args) {
		return jdbc.queryForObject(sql, Integer.class, args);
	}

	@Test // TC-198, TC-199
	void deletingACustomerRemovesWhatIdentifiesThemAndKeepsTheRecords() {
		var venue = bookings.venue(4);
		TestApi.Session customer = fx.customer();
		jdbc.update("UPDATE users SET phone = '+85512999888' WHERE id = ?", customer.userId());
		UUID past = bookings.seed(venue, bookings.table(venue, "P1", 1, 2), customer,
				Instant.now().minus(3, ChronoUnit.DAYS), 90, "COMPLETED");
		jdbc.update("UPDATE reservations SET notes = 'Allergic to peanuts', guest_phone = '+85512999888' WHERE id = ?",
				past);
		LocalDate date = Bookings.date(venue, 5);
		String startsAt = Bookings.at(venue, date, "12:00");
		Map<?, ?> created = client.post().uri("/api/v1/restaurants/" + venue.slug() + "/reservations")
				.header("Authorization", customer.bearer()).header("Idempotency-Key", "delete-me")
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("startsAt", startsAt, "partySize", 4, "notes", "Window please")).exchange().expectStatus()
				.isCreated().returnResult(Map.class).getResponseBody();
		UUID upcoming = UUID.fromString((String) created.get("id"));
		List<String> before = bookings.availableTimes(venue, date, 4);

		delete(fx.admin(), customer.userId()).expectStatus().isNoContent();

		assertThat(user(customer.userId())).containsEntry("status", "DELETED").containsEntry("display_name", "Deleted user")
				.containsEntry("email", "deleted-" + customer.userId() + "@deleted.invalid").containsEntry("phone", null);
		for (UUID id : List.of(past, upcoming)) {
			assertThat(reservation(id)).containsEntry("guest_name", "Deleted guest").containsEntry("guest_phone", null)
					.containsEntry("notes", null).containsEntry("cancellation_reason", null)
					.containsEntry("idempotency_key", null).containsEntry("request_hash", null);
		}
		assertThat(reservation(past)).containsEntry("status", "COMPLETED");
		assertThat(reservation(upcoming)).containsEntry("status", "CANCELLED").containsEntry("cancelled_by", "ADMIN");
		assertThat(bookings.availableTimes(venue, date, 4)).contains("12:00").hasSizeGreaterThan(before.size());

		assertThat(count("SELECT count(*) FROM refresh_tokens WHERE user_id = ?", customer.userId())).isZero();
		fx.api().refresh(customer.refreshToken()).expectStatus().isUnauthorized();
		client.post().uri("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("email", customer.email(), "password", TestApi.PASSWORD)).exchange().expectStatus()
				.isUnauthorized();
		client.post().uri("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
				.body(TestApi.registration("CUSTOMER", customer.email())).exchange().expectStatus().isCreated();

		assertThat(jdbc.queryForList("SELECT details::text FROM audit_events WHERE target_id = ? AND action = 'USER_DELETED'",
				String.class, customer.userId())).containsExactly("{}");
	}

	@Test // TC-200
	void anOwnerStillInUseIsNotDeleted() {
		var venue = bookings.venue(4);
		UUID owner = venue.owner().userId();
		TestApi.Session customer = fx.customer();
		UUID booked = bookings.bookOk(customer, venue, Bookings.at(venue, Bookings.date(venue, 4), "12:00"), 2);

		delete(fx.admin(), owner).expectStatus().isEqualTo(409); // published

		fx.post(fx.admin(), "/api/v1/admin/restaurants/" + venue.id() + "/suspend", Map.of("reason", "Closing"))
				.expectStatus().isOk();
		delete(fx.admin(), owner).expectStatus().isEqualTo(409); // someone is still booked
		assertThat(user(owner)).containsEntry("status", "ACTIVE");

		fx.post(fx.admin(), "/api/v1/admin/reservations/" + booked + "/cancel", Map.of("reason", "Closing"))
				.expectStatus().isOk();
		delete(fx.admin(), owner).expectStatus().isNoContent();

		assertThat(user(owner)).containsEntry("status", "DELETED");
		assertThat(count("SELECT count(*) FROM restaurant_memberships WHERE user_id = ?", owner)).isZero();
		assertThat(count("SELECT count(*) FROM restaurants WHERE id = ?", venue.id())).isEqualTo(1);
	}

	@Test // TC-201
	void onlyAnAdministratorDeletesOnceAndForGood() {
		TestApi.Session customer = fx.customer();
		delete(fx.customer(), customer.userId()).expectStatus().isForbidden();
		delete(fx.owner(), customer.userId()).expectStatus().isForbidden();
		delete(null, customer.userId()).expectStatus().isUnauthorized();
		delete(fx.admin(), fx.admin().userId()).expectStatus().isEqualTo(409);
		delete(fx.admin(), UUID.randomUUID()).expectStatus().isNotFound();
		assertThat(user(customer.userId())).containsEntry("status", "ACTIVE");

		delete(fx.admin(), customer.userId()).expectStatus().isNoContent();

		String base = "/api/v1/admin/users/" + customer.userId();
		delete(fx.admin(), customer.userId()).expectStatus().isEqualTo(409);
		fx.post(fx.admin(), base + "/reactivate", null).expectStatus().isEqualTo(409);
		fx.post(fx.admin(), base + "/suspend", Map.of("reason", "x")).expectStatus().isEqualTo(409);
		fx.post(fx.admin(), base + "/password-reset", null).expectStatus().isEqualTo(409);
		fx.get(fx.admin(), base).expectStatus().isOk().expectBody().jsonPath("$.status").isEqualTo("DELETED");
		assertThat(user(customer.userId())).containsEntry("status", "DELETED");
	}

	@Test // TC-202
	void aTokenIssuedEarlierCannotPutPersonalDataBack() {
		var venue = bookings.venue(4);
		TestApi.Session customer = fx.customer();
		TestApi.Session owner = fx.owner();
		delete(fx.admin(), customer.userId()).expectStatus().isNoContent();
		delete(fx.admin(), owner.userId()).expectStatus().isNoContent();

		bookings.book(customer, venue, Bookings.at(venue, Bookings.date(venue, 3), "12:00"), 2).expectStatus()
				.isUnauthorized();
		fx.patch(customer, "/api/v1/me", Map.of("displayName", "Back Again", "phone", "+85512000111")).expectStatus()
				.isUnauthorized();
		fx.post(owner, "/api/v1/owner/restaurants", Restaurants.completeProfile("Ghost " + Restaurants.token(),
				fx.cuisine(fx.admin(), "Ghost " + Restaurants.token()))).expectStatus().isUnauthorized();
		assertThat(user(customer.userId())).containsEntry("display_name", "Deleted user").containsEntry("phone", null);
	}

	@Test // TC-202: a booking and a deletion at the same moment
	void aBookingMadeDuringDeletionKeepsNoPersonalData() throws Exception {
		var venue = bookings.venue(4);
		TestApi.Session admin = fx.admin();
		for (int i = 0; i < 5; i++) {
			TestApi.Session customer = fx.customer();
			var results = Bookings.concurrently(port, List.of(
					Bookings.bookCall(customer, venue, Bookings.at(venue, Bookings.date(venue, 10 + i), "12:00"), 2, null),
					new Bookings.Call("POST", "/api/v1/admin/users/" + customer.userId() + "/delete", admin.bearer(), null,
							null)));

			assertThat(results.get(1).status()).isEqualTo(204);
			assertThat(results.get(0).status()).isIn(201, 401);
			assertThat(count("SELECT count(*) FROM reservations WHERE customer_user_id = ? "
					+ "AND (guest_name <> 'Deleted guest' OR status = 'CONFIRMED')", customer.userId())).isZero();
		}
	}

	@Test // SPEC-008 §2.3: a suspended customer's token no longer books either
	void aSuspendedCustomerCannotBook() {
		var venue = bookings.venue(4);
		TestApi.Session customer = fx.customer();
		fx.api().suspend(customer.userId());

		bookings.book(customer, venue, Bookings.at(venue, Bookings.date(venue, 3), "12:00"), 2).expectStatus()
				.isForbidden();
	}
}
