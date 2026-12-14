package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.booking.domain.ReservationReference;
import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
@SuppressWarnings("unchecked")
class ReservationCreateIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-078
	@SuppressWarnings("unchecked")
	void customerBooksAnOfferedSlotAndGetsTheSmallestFittingTable() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		UUID t4 = bk.table(v, "T4", 1, 4);
		UUID t2 = bk.table(v, "T2", 1, 2);
		LocalDate date = Bookings.date(v, 3);
		String start = Bookings.at(v, date, "18:00");
		TestApi.Session customer = fx.customer();

		var result = bk.book(customer, v, start, 2).expectStatus().isCreated().returnResult(Map.class);
		Map<String, Object> r = result.getResponseBody();
		assertThat(result.getResponseHeaders().getLocation()).hasToString("/api/v1/me/reservations/" + r.get("id"));
		Restaurants.assertKeys(r, "id", "reference", "status", "restaurant", "startsAt", "endsAt", "localDate",
				"localTime", "partySize", "notes", "cancellable", "cancellationDeadline", "cancelledBy",
				"cancellationReason", "createdAt");
		Restaurants.assertKeys((Map<?, ?>) r.get("restaurant"), "slug", "name", "timeZone");
		assertThat((String) r.get("reference")).matches(ReservationReference.FORMAT);
		Instant startsAt = Instant.parse(start);
		assertThat(r).containsEntry("status", "CONFIRMED").containsEntry("startsAt", start)
				.containsEntry("endsAt", startsAt.plus(Duration.ofMinutes(90)).toString())
				.containsEntry("localDate", date.toString()).containsEntry("localTime", "18:00")
				.containsEntry("partySize", 2).containsEntry("cancellable", true)
				.containsEntry("cancellationDeadline", startsAt.minus(Duration.ofHours(2)).toString())
				.containsEntry("cancelledBy", null).containsEntry("notes", null);
		UUID id = UUID.fromString((String) r.get("id"));

		Map<String, Object> row = jdbc.queryForMap("SELECT table_id, guest_name, guest_phone, time_zone, "
				+ "blocked_until = ends_at AS no_buffer, customer_user_id FROM reservations WHERE id = ?", id);
		assertThat(row).containsEntry("table_id", t2).containsEntry("guest_name", "Test User")
				.containsEntry("guest_phone", null).containsEntry("time_zone", Bookings.PHNOM_PENH)
				.containsEntry("no_buffer", true).containsEntry("customer_user_id", customer.userId());

		Map<String, Object> mine = fx.get(customer, "/api/v1/me/reservations").expectStatus().isOk().returnResult(Map.class)
				.getResponseBody();
		assertThat((List<Map<String, Object>>) mine.get("items")).extracting(i -> i.get("id"))
				.containsExactly(id.toString());

		// The next party of 2 gets the 4-seat table; then nothing fits at 18:00.
		UUID second = bk.bookOk(fx.customer(), v, start, 2);
		assertThat(jdbc.queryForObject("SELECT table_id FROM reservations WHERE id = ?", UUID.class, second))
				.isEqualTo(t4);
		bk.book(fx.customer(), v, start, 2).expectStatus().isEqualTo(409).expectBody().jsonPath("$.code")
				.isEqualTo("SLOT_UNAVAILABLE");
		assertThat(bk.availableTimes(v, date, 2)).doesNotContain("18:00");
	}

	@Test // TC-079
	void slotsThatAreNotOfferedInvalidInputAndWrongRolesAreRejected() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		TestApi.Session customer = fx.customer();
		LocalDate date = Bookings.date(v, 3);
		String path = "/api/v1/restaurants/" + v.slug() + "/reservations";

		fx.put(v.owner(), v.ownerBase() + "/hours/exceptions/" + date.plusDays(1), Map.of("closed", true))
				.expectStatus().isOk();
		for (String start : List.of(Bookings.at(v, date, "18:07"), Bookings.at(v, date, "23:00"),
				Bookings.at(v, date, "21:00"), Bookings.at(v, Bookings.date(v, -1), "18:00"),
				Bookings.at(v, Bookings.date(v, 61), "18:00"), Bookings.at(v, date.plusDays(1), "18:00"))) {
			bk.book(customer, v, start, 2).expectStatus().isEqualTo(422).expectBody().jsonPath("$.code")
					.isEqualTo("SLOT_NOT_OFFERED");
		}
		bk.settings(v, Map.of("minLeadMinutes", 10080)); // a week: three days ahead is too soon
		bk.book(customer, v, Bookings.at(v, date, "18:00"), 2).expectStatus().isEqualTo(422);
		bk.settings(v, Map.of());

		String valid = Bookings.at(v, date, "18:00");
		List<Object[]> invalid = List.of(
				new Object[] { Map.of("startsAt", date + "T18:00:00", "partySize", 2), "startsAt" },
				new Object[] { Map.of("startsAt", Instant.parse(valid).plusSeconds(30).toString(), "partySize", 2), "startsAt" },
				new Object[] { Map.of("partySize", 2), "startsAt" },
				new Object[] { Map.of("startsAt", valid, "partySize", 21), "partySize" },
				new Object[] { Map.of("startsAt", valid, "partySize", 0), "partySize" },
				new Object[] { Map.of("startsAt", valid, "partySize", "4"), "partySize" },
				new Object[] { Map.of("startsAt", valid), "partySize" },
				new Object[] { Map.of("startsAt", valid, "partySize", 2, "notes", "n".repeat(501)), "notes" });
		for (Object[] c : invalid) {
			fx.post(customer, path, c[0]).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
					.isEqualTo("VALIDATION_FAILED").jsonPath("$.errors[0].field").isEqualTo(c[1]);
		}
		for (String field : List.of("tableId", "status", "endsAt", "customerId", "price")) {
			Map<String, Object> body = new HashMap<>(Map.of("startsAt", valid, "partySize", 2));
			body.put(field, "x");
			fx.post(customer, path, body).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
					.isEqualTo("MALFORMED_REQUEST");
		}
		bk.book(v.owner(), v, valid, 2).expectStatus().isForbidden();
		bk.book(fx.admin(), v, valid, 2).expectStatus().isForbidden();
		bk.book(null, v, valid, 2).expectStatus().isUnauthorized();

		TestApi.Session owner = fx.owner();
		UUID pending = fx.completeDraft(owner, "Pending " + Restaurants.token(),
				fx.cuisine(fx.admin(), "Pend " + Restaurants.token()));
		fx.post(owner, "/api/v1/owner/restaurants/" + pending + "/submit", null).expectStatus().isOk();
		fx.post(customer, "/api/v1/restaurants/" + fx.slug(pending) + "/reservations",
				Map.of("startsAt", valid, "partySize", 2)).expectStatus().isNotFound();

		assertThat(jdbc.queryForObject("SELECT count(*) FROM reservations WHERE restaurant_id = ?", Integer.class,
				v.id())).isZero();
	}

	@Test // TC-084
	void overlappingOwnReservationsAndTheUpcomingLimitAreEnforced() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4, 4);
		Venue w = bk.venue();
		UUID wTable = bk.table(w, "W", 1, 4);
		LocalDate date = Bookings.date(v, 3);
		TestApi.Session customer = fx.customer();

		bk.bookOk(customer, v, Bookings.at(v, date, "18:30"), 2);
		bk.book(customer, v, Bookings.at(v, date, "19:00"), 2).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("OVERLAPPING_RESERVATION");
		bk.bookOk(customer, w, Bookings.at(w, date, "19:00"), 2); // another restaurant is allowed
		bk.bookOk(customer, v, Bookings.at(v, date, "20:00"), 2); // back to back at the same one is allowed

		TestApi.Session busy = fx.customer();
		for (int i = 0; i < 5; i++) {
			bk.seed(w, wTable, busy, Instant.now().plus(10 + i, ChronoUnit.DAYS), 90, "CONFIRMED");
		}
		bk.book(busy, v, Bookings.at(v, date, "12:00"), 2).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("RESERVATION_LIMIT_REACHED");
	}
}
