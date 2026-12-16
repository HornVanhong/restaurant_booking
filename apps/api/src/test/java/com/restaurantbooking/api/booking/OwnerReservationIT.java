package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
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
class OwnerReservationIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@SuppressWarnings("unchecked")
	private static List<Object> ids(Map<?, ?> page) {
		return ((List<Map<String, Object>>) page.get("items")).stream().map(i -> i.get("id")).toList();
	}

	@Test // TC-089
	@SuppressWarnings("unchecked")
	void ownerListsReservationsByLocalDateAndStatus() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4, 4, 4);
		TestApi.Session c1 = fx.customer();
		TestApi.Session c2 = fx.customer();
		LocalDate d = Bookings.date(v, 3);
		UUID evening = bk.bookOk(c2, v, Bookings.at(v, d, "18:00"), 2);
		UUID noon = bk.bookOk(c1, v, Bookings.at(v, d, "12:00"), 3);
		UUID nextDay = bk.bookOk(c1, v, Bookings.at(v, d.plusDays(1), "12:00"), 2);
		UUID cancelled = bk.bookOk(c2, v, Bookings.at(v, d.plusDays(2), "12:00"), 2);
		fx.post(c2, "/api/v1/me/reservations/" + cancelled + "/cancel", null).expectStatus().isOk();
		String list = v.ownerBase() + "/reservations";

		Map<String, Object> day = fx.get(v.owner(), list + "?from=" + d + "&to=" + d).expectStatus().isOk().returnResult(Map.class)
				.getResponseBody();
		assertThat(ids(day)).containsExactly(noon.toString(), evening.toString());
		Map<String, Object> first = ((List<Map<String, Object>>) day.get("items")).getFirst();
		Restaurants.assertKeys(first, "id", "reference", "status", "startsAt", "endsAt", "localDate", "localTime",
				"partySize", "table", "guest", "notes", "cancelledBy", "cancellationReason", "statusChangedAt",
				"createdAt", "source");
		Restaurants.assertKeys((Map<?, ?>) first.get("table"), "id", "label");
		// Registered without a phone: the guest phone is null, not an error (guest_phone is nullable).
		assertThat((Map<String, Object>) first.get("guest")).containsEntry("name", "Test User")
				.containsEntry("phone", null).hasSize(2);
		assertThat(first).containsEntry("localTime", "12:00").containsEntry("partySize", 3);
		String raw = fx.get(v.owner(), list + "?from=" + d + "&to=" + d).returnResult(String.class).getResponseBody();
		assertThat(raw).doesNotContain(c1.email(), c2.email());

		Map<String, Object> range = fx.get(v.owner(), list + "?from=" + d + "&to=" + d.plusDays(2)).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		assertThat(ids(range)).containsExactly(noon.toString(), evening.toString(), nextDay.toString(),
				cancelled.toString());
		assertThat(ids(fx.get(v.owner(), list + "?from=" + d + "&to=" + d.plusDays(2) + "&status=CANCELLED")
				.expectStatus().isOk().returnResult(Map.class).getResponseBody())).containsExactly(cancelled.toString());
		assertThat(ids(fx.get(v.owner(), list + "?from=" + d + "&to=" + d.plusDays(2) + "&status=CONFIRMED,CANCELLED")
				.expectStatus().isOk().returnResult(Map.class).getResponseBody())).hasSize(4);
		assertThat(ids(fx.get(v.owner(), list).expectStatus().isOk().returnResult(Map.class).getResponseBody()))
				.isEmpty(); // default: today
		fx.get(v.owner(), list + "/" + noon).expectStatus().isOk().expectBody().jsonPath("$.id")
				.isEqualTo(noon.toString());
	}

	@Test // TC-090
	void ownersSeeAndChangeOnlyTheirOwnRestaurantsReservations() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue a = bk.venue(4);
		Venue b = bk.venue(4);
		LocalDate d = Bookings.date(a, 3);
		UUID ra = bk.bookOk(fx.customer(), a, Bookings.at(a, d, "18:00"), 2);
		UUID rb = bk.bookOk(fx.customer(), b, Bookings.at(b, d, "18:00"), 2);
		long auditB = fx.auditCount(b.id());

		Map<String, Object> listA = fx.get(a.owner(), a.ownerBase() + "/reservations?from=" + d + "&to=" + d).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		assertThat(ids(listA)).containsExactly(ra.toString());

		String viaA = a.ownerBase() + "/reservations/" + rb;
		fx.get(a.owner(), viaA).expectStatus().isNotFound();
		fx.post(a.owner(), viaA + "/cancel", Map.of("reason", "x")).expectStatus().isNotFound();
		fx.post(a.owner(), viaA + "/complete", null).expectStatus().isNotFound();
		fx.post(a.owner(), viaA + "/no-show", null).expectStatus().isNotFound();
		String viaB = b.ownerBase() + "/reservations";
		fx.get(a.owner(), viaB + "?from=" + d + "&to=" + d).expectStatus().isNotFound();
		fx.get(a.owner(), viaB + "/" + rb).expectStatus().isNotFound();
		fx.post(a.owner(), viaB + "/" + rb + "/cancel", Map.of("reason", "x")).expectStatus().isNotFound();
		assertThat(bk.status(rb)).isEqualTo("CONFIRMED");
		assertThat(fx.auditCount(b.id())).isEqualTo(auditB);

		fx.get(fx.customer(), viaB).expectStatus().isForbidden();
		fx.get(fx.admin(), viaB).expectStatus().isForbidden();
	}

	@Test // TC-091
	void ownerTransitionsFollowTheLifecycle() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		UUID t1 = bk.table(v, "T1", 1, 4);
		UUID t2 = bk.table(v, "T2", 1, 4);
		TestApi.Session c = fx.customer();
		LocalDate d = Bookings.date(v, 3);
		String base = v.ownerBase() + "/reservations/";

		UUID future = bk.bookOk(c, v, Bookings.at(v, d, "18:00"), 2);
		fx.post(v.owner(), base + future + "/cancel", null).expectStatus().isBadRequest().expectBody()
				.jsonPath("$.errors[0].field").isEqualTo("reason");
		fx.post(v.owner(), base + future + "/cancel", Map.of("reason", "  ")).expectStatus().isBadRequest();
		fx.post(v.owner(), base + future + "/cancel", Map.of("reason", "Kitchen closed")).expectStatus().isOk()
				.expectBody().jsonPath("$.status").isEqualTo("CANCELLED").jsonPath("$.cancelledBy").isEqualTo("RESTAURANT")
				.jsonPath("$.cancellationReason").isEqualTo("Kitchen closed").jsonPath("$.statusChangedAt").exists();
		fx.post(v.owner(), base + future + "/cancel", Map.of("reason", "Again")).expectStatus().isOk().expectBody()
				.jsonPath("$.cancellationReason").isEqualTo("Kitchen closed");
		fx.get(c, "/api/v1/me/reservations/" + future).expectStatus().isOk().expectBody()
				.jsonPath("$.cancelledBy").isEqualTo("RESTAURANT").jsonPath("$.cancellationReason").isEqualTo("Kitchen closed");

		UUID started = bk.seed(v, t1, c, Instant.now().minus(30, ChronoUnit.MINUTES), 90, "CONFIRMED");
		fx.post(v.owner(), base + started + "/complete", null).expectStatus().isOk().expectBody().jsonPath("$.status")
				.isEqualTo("COMPLETED");
		fx.post(v.owner(), base + started + "/complete", null).expectStatus().isOk();
		fx.post(v.owner(), base + started + "/no-show", null).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("INVALID_STATUS_TRANSITION");
		fx.post(v.owner(), base + started + "/cancel", Map.of("reason", "x")).expectStatus().isEqualTo(409);

		UUID missed = bk.seed(v, t2, c, Instant.now().minus(20, ChronoUnit.MINUTES), 90, "CONFIRMED");
		fx.post(v.owner(), base + missed + "/no-show", null).expectStatus().isOk().expectBody().jsonPath("$.status")
				.isEqualTo("NO_SHOW");

		UUID upcoming = bk.bookOk(fx.customer(), v, Bookings.at(v, d.plusDays(1), "18:00"), 2);
		fx.post(v.owner(), base + upcoming + "/complete", null).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("INVALID_STATUS_TRANSITION");
		fx.post(v.owner(), base + upcoming + "/no-show", null).expectStatus().isEqualTo(409);
		assertThat(bk.status(upcoming)).isEqualTo("CONFIRMED");

		UUID running = bk.seed(v, t1, c, Instant.now().minus(5, ChronoUnit.HOURS), 90, "CONFIRMED");
		fx.post(v.owner(), base + running + "/cancel", Map.of("reason", "Late")).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("CANCELLATION_WINDOW_PASSED");
	}

	@Test // TC-092
	void invalidListParametersAreRejected() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		LocalDate d = Bookings.date(v, 0);
		String list = v.ownerBase() + "/reservations";
		for (String q : List.of("?from=" + d.plusDays(1) + "&to=" + d, "?from=" + d + "&to=" + d.plusDays(31),
				"?from=2027-13-01", "?from=2027-02-30", "?status=OPEN", "?status=CONFIRMED,", "?foo=1", "?size=101",
				"?page=-1")) {
			fx.get(v.owner(), list + q).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
					.isEqualTo("VALIDATION_FAILED");
		}
		fx.get(v.owner(), list + "?from=" + d + "&to=" + d.plusDays(30)).expectStatus().isOk();
	}
}
