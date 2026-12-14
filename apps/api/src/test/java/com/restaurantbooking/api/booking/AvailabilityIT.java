package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
@SuppressWarnings("unchecked")
class AvailabilityIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-076
	@SuppressWarnings("unchecked")
	void fullyReservedSlotsAreNotOfferedAndCancellationFreesThem() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		LocalDate date = Bookings.date(v, 3);

		Map<String, Object> body = fx.get(null, "/api/v1/restaurants/" + v.slug() + "/availability?date=" + date + "&partySize=2")
				.expectStatus().isOk().returnResult(Map.class).getResponseBody();
		Restaurants.assertKeys(body, "date", "timeZone", "partySize", "durationMinutes", "slots");
		assertThat(body).containsEntry("date", date.toString()).containsEntry("timeZone", Bookings.PHNOM_PENH)
				.containsEntry("partySize", 2).containsEntry("durationMinutes", 90);
		List<Map<String, Object>> slots = (List<Map<String, Object>>) body.get("slots");
		assertThat(slots).hasSize(43); // 10:00 .. 20:30 every 15 minutes (22:00 close - 90 minutes)
		Restaurants.assertKeys(slots.getFirst(), "time", "startsAt");
		assertThat(slots.getFirst()).containsEntry("time", "10:00")
				.containsEntry("startsAt", Bookings.at(v, date, "10:00"));
		assertThat(slots.getLast()).containsEntry("time", "20:30");

		TestApi.Session customer = fx.customer();
		UUID booked = bk.bookOk(customer, v, Bookings.at(v, date, "18:00"), 2);
		List<String> after = bk.availableTimes(v, date, 2);
		assertThat(after).contains("16:30", "19:30").doesNotContain("16:45", "17:00", "18:00", "19:00", "19:15");
		assertThat(after).hasSize(43 - 11); // 16:45 .. 19:15 overlap [18:00, 19:30)

		fx.post(customer, "/api/v1/me/reservations/" + booked + "/cancel", null).expectStatus().isOk();
		assertThat(bk.availableTimes(v, date, 2)).hasSize(43).contains("18:00");

		// A 15-minute buffer after each booking.
		bk.settings(v, Map.of("bufferMinutes", 15));
		bk.bookOk(fx.customer(), v, Bookings.at(v, date, "18:00"), 2);
		assertThat(bk.availableTimes(v, date, 2)).contains("16:15", "19:45").doesNotContain("16:30", "19:30");

		// Closed date, and a party no table can seat.
		fx.put(v.owner(), v.ownerBase() + "/hours/exceptions/" + date.plusDays(1), Map.of("closed", true))
				.expectStatus().isOk();
		assertThat(bk.availableTimes(v, date.plusDays(1), 2)).isEmpty();
		assertThat(bk.availableTimes(v, date, 5)).isEmpty();
	}

	@Test // TC-077
	void invalidQueriesAreRejectedAndNonPublicRestaurantsAreNotFound() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		String base = "/api/v1/restaurants/" + v.slug() + "/availability";
		LocalDate today = Bookings.date(v, 0);

		String[][] cases = { { "?date=" + today.minusDays(1) + "&partySize=2", "date" },
				{ "?date=" + today.plusDays(61) + "&partySize=2", "date" }, { "?date=2027-02-30&partySize=2", "date" },
				{ "?date=15-01-2027&partySize=2", "date" }, { "?partySize=2", "date" }, { "?date=" + today, "partySize" },
				{ "?date=" + today + "&partySize=21", "partySize" }, { "?date=" + today + "&partySize=0", "partySize" },
				{ "?date=" + today + "&partySize=abc", "partySize" }, { "?date=" + today + "&partySize=51", "partySize" },
				{ "?date=" + today + "&partySize=2&foo=1", "foo" } };
		for (String[] c : cases) {
			fx.get(null, base + c[0]).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
					.isEqualTo("VALIDATION_FAILED").jsonPath("$.errors[0].field").isEqualTo(c[1]);
		}
		fx.get(null, base + "?date=" + today.plusDays(60) + "&partySize=2").expectStatus().isOk();

		TestApi.Session owner = fx.owner();
		UUID pending = fx.completeDraft(owner, "Pending " + Restaurants.token(), cuisine(fx));
		fx.post(owner, "/api/v1/owner/restaurants/" + pending + "/submit", null).expectStatus().isOk();
		Map<String, Object> hidden = fx.get(null, "/api/v1/restaurants/" + fx.slug(pending) + "/availability?date=" + today
				+ "&partySize=2").expectStatus().isNotFound().returnResult(Map.class).getResponseBody();
		Map<String, Object> unknown = fx.get(null, "/api/v1/restaurants/no-such-" + Restaurants.token() + "/availability?date="
				+ today + "&partySize=2").expectStatus().isNotFound().returnResult(Map.class).getResponseBody();
		assertThat(hidden.get("code")).isEqualTo(unknown.get("code"));
		assertThat(hidden.get("detail")).isEqualTo(unknown.get("detail"));
	}

	private static UUID cuisine(Restaurants fx) {
		return fx.cuisine(fx.admin(), "Avail " + Restaurants.token());
	}
}
