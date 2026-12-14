package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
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
class OwnerAnalyticsIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private static String path(Venue venue) {
		return venue.ownerBase() + "/analytics";
	}

	private static Map<String, Object> read(Restaurants fx, Venue venue, String query) {
		return fx.get(venue.owner(), path(venue) + query).expectStatus().isOk().returnResult(Map.class).getResponseBody();
	}

	private static Map<String, Object> totals(int reservations, int covers) {
		return Map.of("reservations", reservations, "covers", covers);
	}

	private static Map<String, Object> day(LocalDate date, int confirmed, int completed, int cancelled, int noShow,
			int covers) {
		return Map.of("date", date.toString(), "confirmed", confirmed, "completed", completed, "cancelled", cancelled,
				"noShow", noShow, "covers", covers);
	}

	@Test // TC-123
	void reportsCountsCoversAndADailySeries() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(8, 8, 8);
		LocalDate d = Bookings.date(v, 3);
		bk.bookOk(fx.customer(), v, Bookings.at(v, d, "12:00"), 2);
		bk.bookOk(fx.customer(), v, Bookings.at(v, d, "14:00"), 3);
		bk.bookOk(fx.customer(), v, Bookings.at(v, d, "18:00"), 4);
		TestApi.Session canceller = fx.customer();
		UUID cancelled = bk.bookOk(canceller, v, Bookings.at(v, d, "20:00"), 2);
		fx.post(canceller, "/api/v1/me/reservations/" + cancelled + "/cancel", null).expectStatus().isOk();

		Map<String, Object> result = read(fx, v, "?from=" + d.minusDays(1) + "&to=" + d.plusDays(1));

		Restaurants.assertKeys(result, "from", "to", "timeZone", "totals", "byStatus", "days");
		assertThat(result).containsEntry("from", d.minusDays(1).toString()).containsEntry("to", d.plusDays(1).toString())
				.containsEntry("timeZone", Bookings.PHNOM_PENH).containsEntry("totals", totals(4, 9));
		assertThat((Map<String, Object>) result.get("byStatus")).containsOnly(Map.entry("CONFIRMED", totals(3, 9)),
				Map.entry("COMPLETED", totals(0, 0)), Map.entry("CANCELLED", totals(1, 2)),
				Map.entry("NO_SHOW", totals(0, 0)));
		assertThat((List<Object>) result.get("days")).containsExactly(day(d.minusDays(1), 0, 0, 0, 0, 0),
				day(d, 3, 0, 1, 0, 9), day(d.plusDays(1), 0, 0, 0, 0, 0));
	}

	@Test // TC-123
	void countsCompletedGuestsAsCoversButNotNoShows() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		UUID table = bk.table(v, "T1", 1, 4);
		LocalDate d = Bookings.date(v, -5);
		ZoneId zone = v.zoneId();
		bk.seed(v, table, fx.customer(), d.atTime(12, 0).atZone(zone).toInstant(), 60, "COMPLETED");
		bk.seed(v, table, fx.customer(), d.atTime(15, 0).atZone(zone).toInstant(), 60, "NO_SHOW");

		Map<String, Object> result = read(fx, v, "?from=" + d + "&to=" + d);

		assertThat(result).containsEntry("totals", totals(2, 2));
		assertThat((Map<String, Object>) result.get("byStatus")).containsEntry("COMPLETED", totals(1, 2))
				.containsEntry("NO_SHOW", totals(1, 2));
		assertThat((List<Object>) result.get("days")).containsExactly(day(d, 0, 1, 0, 1, 2));
	}

	@Test // TC-124
	void daysFollowTheRestaurantsTimeZoneAcrossADaylightSavingChange() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue("America/New_York", "10:00", "22:00");
		ZoneId zone = v.zoneId();
		LocalDate change = LocalDate.of(2027, 3, 14); // clocks go forward at 02:00
		int table = 0;
		for (String at : List.of("2027-03-12T23:59", "2027-03-13T00:00", "2027-03-14T23:30", "2027-03-15T00:00",
				"2027-03-15T23:59", "2027-03-16T00:00")) {
			UUID id = bk.table(v, "T" + (++table), 1, 4);
			bk.seed(v, id, fx.customer(), LocalDateTime.parse(at).atZone(zone).toInstant(), 30, "CONFIRMED");
		}

		Map<String, Object> result = read(fx, v, "?from=" + change.minusDays(1) + "&to=" + change.plusDays(1));

		assertThat((List<Object>) result.get("days")).containsExactly(day(change.minusDays(1), 1, 0, 0, 0, 2),
				day(change, 1, 0, 0, 0, 2), day(change.plusDays(1), 2, 0, 0, 0, 4));
		assertThat(result).containsEntry("totals", totals(4, 8));
	}

	@Test // TC-125
	void validatesTheRangeAndDefaultsToTheLastThirtyDays() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		LocalDate today = Bookings.date(v, 0);

		Map<String, Object> defaults = read(fx, v, "");
		assertThat(defaults).containsEntry("from", today.minusDays(29).toString()).containsEntry("to", today.toString());
		assertThat((List<Object>) defaults.get("days")).hasSize(30);
		assertThat((List<Object>) read(fx, v, "?from=2027-01-01&to=2028-01-01").get("days")).hasSize(366);

		for (String query : List.of("?from=2027-01-01&to=2028-01-02", "?from=2027-02-02&to=2027-02-01",
				"?from=2027-02-30", "?to=tomorrow", "?from=" + today + "&status=CONFIRMED", "?from=" + today.plusDays(1))) {
			fx.get(v.owner(), path(v) + query).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
					.isEqualTo("VALIDATION_FAILED");
		}
	}

	@Test // TC-126
	void onlyAMemberOwnerGetsFiguresAndTheyHoldNoPersonalData() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		Venue other = bk.venue(4);
		LocalDate d = Bookings.date(v, 3);
		TestApi.Session customer = fx.customer();
		UUID reservation = bk.bookOk(customer, v, Bookings.at(v, d, "18:00"), 2);
		String query = path(v) + "?from=" + d + "&to=" + d;

		fx.get(other.owner(), "/api/v1/owner/restaurants/" + UUID.randomUUID() + "/analytics").expectStatus().isNotFound();
		fx.get(other.owner(), query).expectStatus().isNotFound().expectBody().jsonPath("$.code").isEqualTo("NOT_FOUND");
		fx.get(customer, query).expectStatus().isForbidden();
		fx.get(fx.admin(), query).expectStatus().isForbidden();
		fx.get(null, query).expectStatus().isUnauthorized();

		String body = fx.get(v.owner(), query).expectStatus().isOk().returnResult(String.class).getResponseBody();
		assertThat(body).doesNotContain("Test User", customer.email(), reservation.toString(),
				customer.userId().toString());
	}
}
