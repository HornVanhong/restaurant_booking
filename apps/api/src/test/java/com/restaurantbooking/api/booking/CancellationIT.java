package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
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
class CancellationIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-087
	void customerCancelsBeforeTheCutoffAndRepeatIsANoOp() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		TestApi.Session c = fx.customer();
		var date = Bookings.date(v, 3);
		UUID id = bk.bookOk(c, v, Bookings.at(v, date, "18:00"), 2);

		Map<String, Object> cancelled = fx.post(c, "/api/v1/me/reservations/" + id + "/cancel", Map.of("reason", "Plans changed"))
				.expectStatus().isOk().returnResult(Map.class).getResponseBody();
		assertThat(cancelled).containsEntry("status", "CANCELLED").containsEntry("cancelledBy", "CUSTOMER")
				.containsEntry("cancellable", false).containsEntry("cancellationReason", "Plans changed");
		String changedAt = jdbc.queryForObject("SELECT status_changed_at::text FROM reservations WHERE id = ?",
				String.class, id);
		fx.post(c, "/api/v1/me/reservations/" + id + "/cancel", null).expectStatus().isOk().expectBody()
				.jsonPath("$.status").isEqualTo("CANCELLED").jsonPath("$.cancellationReason").isEqualTo("Plans changed");
		assertThat(jdbc.queryForObject("SELECT status_changed_at::text FROM reservations WHERE id = ?", String.class, id))
				.isEqualTo(changedAt);
		assertThat(bk.availableTimes(v, date, 2)).contains("18:00");

		// Suspended restaurant: existing reservations stay visible and cancellable.
		UUID other = bk.bookOk(c, v, Bookings.at(v, date.plusDays(1), "18:00"), 2);
		fx.post(fx.admin(), "/api/v1/admin/restaurants/" + v.id() + "/suspend", Map.of("reason", "Inspection"))
				.expectStatus().isOk();
		fx.get(c, "/api/v1/me/reservations/" + other).expectStatus().isOk();
		bk.book(c, v, Bookings.at(v, date.plusDays(2), "18:00"), 2).expectStatus().isNotFound();
		fx.post(c, "/api/v1/me/reservations/" + other + "/cancel", null).expectStatus().isOk().expectBody()
				.jsonPath("$.status").isEqualTo("CANCELLED");
	}

	@Test // TC-088
	void cancellationInsideTheCutoffOrFromAFinalStateIsRefused() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		UUID t1 = bk.table(v, "T1", 1, 4);
		UUID t2 = bk.table(v, "T2", 1, 4);
		TestApi.Session c = fx.customer();
		UUID soon = bk.seed(v, t1, c, Instant.now().plus(60, ChronoUnit.MINUTES), 90, "CONFIRMED");

		fx.post(c, "/api/v1/me/reservations/" + soon + "/cancel", null).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("CANCELLATION_WINDOW_PASSED");
		assertThat(bk.status(soon)).isEqualTo("CONFIRMED");
		fx.get(c, "/api/v1/me/reservations/" + soon).expectStatus().isOk().expectBody().jsonPath("$.cancellable")
				.isEqualTo(false);

		UUID completed = bk.seed(v, t2, c, Instant.now().minus(3, ChronoUnit.DAYS), 90, "COMPLETED");
		UUID noShow = bk.seed(v, t2, c, Instant.now().minus(2, ChronoUnit.DAYS), 90, "NO_SHOW");
		for (UUID id : new UUID[] { completed, noShow }) {
			fx.post(c, "/api/v1/me/reservations/" + id + "/cancel", null).expectStatus().isEqualTo(409).expectBody()
					.jsonPath("$.code").isEqualTo("INVALID_STATUS_TRANSITION");
		}

		// The cutoff is the restaurant's setting: with 0 minutes the same reservation can be cancelled.
		bk.settings(v, Map.of("customerCancelCutoffMinutes", 0));
		fx.post(c, "/api/v1/me/reservations/" + soon + "/cancel", null).expectStatus().isOk();
	}
}
