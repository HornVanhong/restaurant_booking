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
class CustomerReservationIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-085
	@SuppressWarnings("unchecked")
	void customerListsUpcomingAndPastReservations() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		UUID table = bk.table(v, "T", 1, 4);
		TestApi.Session c = fx.customer();
		LocalDate d = Bookings.date(v, 3);
		UUID first = bk.bookOk(c, v, Bookings.at(v, d, "12:00"), 2);
		UUID second = bk.bookOk(c, v, Bookings.at(v, d.plusDays(1), "12:00"), 2);
		UUID cancelled = bk.bookOk(c, v, Bookings.at(v, d.plusDays(2), "12:00"), 2);
		fx.post(c, "/api/v1/me/reservations/" + cancelled + "/cancel", null).expectStatus().isOk();
		UUID past = bk.seed(v, table, c, Instant.now().minus(3, ChronoUnit.DAYS), 90, "COMPLETED");

		Map<String, Object> upcoming = fx.get(c, "/api/v1/me/reservations").expectStatus().isOk().returnResult(Map.class)
				.getResponseBody();
		assertThat((List<Map<String, Object>>) upcoming.get("items")).extracting(i -> i.get("id"))
				.containsExactly(first.toString(), second.toString());
		assertThat(upcoming.get("totalElements")).isEqualTo(2);
		Map<String, Object> paged = fx.get(c, "/api/v1/me/reservations?scope=upcoming&size=1").expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		assertThat((List<?>) paged.get("items")).hasSize(1);
		assertThat(paged.get("totalPages")).isEqualTo(2);
		Map<String, Object> pastPage = fx.get(c, "/api/v1/me/reservations?scope=past").expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		assertThat((List<Map<String, Object>>) pastPage.get("items")).extracting(i -> i.get("id"))
				.containsExactly(cancelled.toString(), past.toString());

		Map<String, Object> detail = fx.get(c, "/api/v1/me/reservations/" + first).expectStatus().isOk().returnResult(Map.class)
				.getResponseBody();
		Restaurants.assertKeys(detail, "id", "reference", "status", "restaurant", "startsAt", "endsAt", "localDate",
				"localTime", "partySize", "notes", "cancellable", "cancellationDeadline", "cancelledBy",
				"cancellationReason", "createdAt");
		assertThat((Map<String, Object>) detail.get("restaurant")).containsEntry("slug", v.slug());
		String raw = fx.get(c, "/api/v1/me/reservations/" + first).returnResult(String.class).getResponseBody();
		assertThat(raw).doesNotContain(table.toString(), "guest", "table");

		fx.get(c, "/api/v1/me/reservations?scope=all").expectStatus().isBadRequest();
		fx.get(c, "/api/v1/me/reservations?foo=1").expectStatus().isBadRequest();
		fx.get(c, "/api/v1/me/reservations?size=101").expectStatus().isBadRequest();
	}

	@Test // TC-086
	void customersCannotSeeOrCancelEachOthersReservations() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		TestApi.Session a = fx.customer();
		TestApi.Session b = fx.customer();
		UUID mine = bk.bookOk(a, v, Bookings.at(v, Bookings.date(v, 3), "18:00"), 2);

		Map<String, Object> foreign = fx.get(b, "/api/v1/me/reservations/" + mine).expectStatus().isNotFound()
				.returnResult(Map.class).getResponseBody();
		Map<String, Object> unknown = fx.get(b, "/api/v1/me/reservations/" + UUID.randomUUID()).expectStatus().isNotFound()
				.returnResult(Map.class).getResponseBody();
		assertThat(foreign.get("detail")).isEqualTo(unknown.get("detail"));
		fx.post(b, "/api/v1/me/reservations/" + mine + "/cancel", null).expectStatus().isNotFound();
		assertThat(bk.status(mine)).isEqualTo("CONFIRMED");
		Map<String, Object> bList = fx.get(b, "/api/v1/me/reservations").expectStatus().isOk().returnResult(Map.class)
				.getResponseBody();
		assertThat(bList.get("totalElements")).isEqualTo(0);

		fx.get(v.owner(), "/api/v1/me/reservations").expectStatus().isForbidden();
		fx.get(fx.admin(), "/api/v1/me/reservations/" + mine).expectStatus().isForbidden();
		fx.get(null, "/api/v1/me/reservations").expectStatus().isUnauthorized();
	}
}
