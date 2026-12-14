package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.zone.ZoneOffsetTransition;
import java.time.zone.ZoneRules;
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
class TimeZoneIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-093
	@SuppressWarnings("unchecked")
	void instantsAreUtcAndLocalDatesFollowTheRestaurantZone() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(Bookings.PHNOM_PENH, "06:00", "10:00");
		bk.table(v, "T", 1, 4);
		LocalDate d = Bookings.date(v, 3);
		String start = Bookings.at(v, d, "06:00");
		assertThat(start).isEqualTo(d.minusDays(1) + "T23:00:00Z");

		Map<String, Object> r = bk.book(fx.customer(), v, start, 2).expectStatus().isCreated().returnResult(Map.class)
				.getResponseBody();
		assertThat(r).containsEntry("startsAt", start).containsEntry("localDate", d.toString())
				.containsEntry("localTime", "06:00");
		UUID id = UUID.fromString((String) r.get("id"));
		assertThat(jdbc.queryForObject("SELECT starts_at FROM reservations WHERE id = ?", Timestamp.class, id).toInstant())
				.isEqualTo(Instant.parse(start));

		String list = v.ownerBase() + "/reservations";
		Map<String, Object> onD = fx.get(v.owner(), list + "?from=" + d + "&to=" + d).expectStatus().isOk().returnResult(Map.class)
				.getResponseBody();
		assertThat((List<Map<String, Object>>) onD.get("items")).extracting(i -> i.get("id")).containsExactly(id.toString());
		Map<String, Object> before = fx.get(v.owner(), list + "?from=" + d.minusDays(1) + "&to=" + d.minusDays(1)).expectStatus()
				.isOk().returnResult(Map.class).getResponseBody();
		assertThat((List<?>) before.get("items")).isEmpty();
	}

	@Test // TC-094
	@SuppressWarnings("unchecked")
	void availabilityOnADaylightSavingTransitionDateIsConsistent() {
		Bookings bk = new Bookings(client, jdbc);
		ZoneId zone = ZoneId.of("America/New_York");
		Venue v = bk.venue(zone.getId(), "00:00", "23:45");
		bk.table(v, "T", 1, 4);
		bk.settings(v, Map.of("horizonDays", 365, "minLeadMinutes", 0));

		ZoneRules rules = zone.getRules();
		ZoneOffsetTransition transition = rules.nextTransition(Instant.now());
		LocalDate date = LocalDate.ofInstant(transition.getInstant(), zone);
		if (!date.isAfter(LocalDate.now(zone))) { // today: earlier slots are already past, use the next one
			transition = rules.nextTransition(transition.getInstant());
			date = LocalDate.ofInstant(transition.getInstant(), zone);
		}

		Map<String, Object> body = bk.fx().get(null, "/api/v1/restaurants/" + v.slug() + "/availability?date=" + date
				+ "&partySize=2").expectStatus().isOk().returnResult(Map.class).getResponseBody();
		List<Map<String, Object>> slots = (List<Map<String, Object>>) body.get("slots");
		List<String> times = slots.stream().map(s -> (String) s.get("time")).toList();
		List<Instant> instants = slots.stream().map(s -> Instant.parse((String) s.get("startsAt"))).toList();
		assertThat(times).doesNotHaveDuplicates();
		assertThat(instants).isSorted().doesNotHaveDuplicates();
		for (int i = 0; i < slots.size(); i++) {
			LocalTime local = LocalTime.parse(times.get(i));
			assertThat(rules.getValidOffsets(date.atTime(local))).as(times.get(i)).isNotEmpty();
			assertThat(instants.get(i).atZone(zone).toLocalTime()).isEqualTo(local);
		}
		if (transition.isGap()) {
			assertThat(times).noneMatch(t -> t.startsWith("02:")).contains("01:45", "03:00");
		}
		else {
			int i = times.indexOf("01:00");
			assertThat(instants.get(i)).isEqualTo(date.atTime(1, 0).atOffset(transition.getOffsetBefore()).toInstant());
		}

		TestApi.Session c = bk.fx().customer();
		String start = (String) slots.get(times.indexOf("01:30")).get("startsAt");
		Map<String, Object> r = bk.book(c, v, start, 2).expectStatus().isCreated().returnResult(Map.class).getResponseBody();
		assertThat(Duration.between(Instant.parse((String) r.get("startsAt")), Instant.parse((String) r.get("endsAt"))))
				.isEqualTo(Duration.ofMinutes(90));
		assertThat(r).containsEntry("localTime", "01:30").containsEntry("localDate", date.toString());
	}

	@Test // TC-095
	void timeZoneCannotChangeWhileUpcomingReservationsExist() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		TestApi.Session c = fx.customer();
		UUID id = bk.bookOk(c, v, Bookings.at(v, Bookings.date(v, 3), "18:00"), 2);

		fx.patch(v.owner(), v.ownerBase(), Map.of("timeZone", "Asia/Bangkok")).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("TIME_ZONE_LOCKED");
		assertThat(jdbc.queryForObject("SELECT time_zone FROM restaurants WHERE id = ?", String.class, v.id()))
				.isEqualTo(Bookings.PHNOM_PENH);
		fx.patch(v.owner(), v.ownerBase(), Map.of("timeZone", Bookings.PHNOM_PENH, "website", "https://example.com"))
				.expectStatus().isOk(); // same zone: allowed

		fx.post(c, "/api/v1/me/reservations/" + id + "/cancel", null).expectStatus().isOk();
		fx.patch(v.owner(), v.ownerBase(), Map.of("timeZone", "Asia/Bangkok")).expectStatus().isOk().expectBody()
				.jsonPath("$.timeZone").isEqualTo("Asia/Bangkok");
	}
}
