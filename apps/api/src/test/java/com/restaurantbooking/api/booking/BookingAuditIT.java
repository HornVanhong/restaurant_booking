package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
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
class BookingAuditIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-098
	@SuppressWarnings("unchecked")
	void operatorActionsAreAuditedWithoutGuestData() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		TestApi.Session owner = v.owner();
		long before = fx.auditCount(v.id());

		bk.settings(v, Map.of("durationMinutes", 120));
		UUID t1 = bk.table(v, "T1", 1, 4);
		UUID t2 = bk.table(v, "T2", 1, 4);
		UUID spare = bk.table(v, "Spare", 1, 2);
		fx.patch(owner, v.ownerBase() + "/tables/" + t2, Map.of("area", "Garden")).expectStatus().isOk();
		fx.delete(owner, v.ownerBase() + "/tables/" + spare).expectStatus().isNoContent();

		TestApi.Session c = fx.customer();
		fx.patch(c, "/api/v1/me", Map.of("phone", "+85599112233", "displayName", "Sokha Guest")).expectStatus().isOk();
		Map<String, Object> booked = fx.post(c, "/api/v1/restaurants/" + v.slug() + "/reservations",
				Map.of("startsAt", Bookings.at(v, Bookings.date(v, 3), "18:00"), "partySize", 2, "notes",
						"Allergy: peanuts")).expectStatus().isCreated().returnResult(Map.class).getResponseBody();
		String future = (String) booked.get("id");
		String base = v.ownerBase() + "/reservations/";
		fx.get(owner, base + future).expectStatus().isOk().expectBody().jsonPath("$.guest.phone")
				.isEqualTo("+85599112233").jsonPath("$.guest.name").isEqualTo("Sokha Guest")
				.jsonPath("$.notes").isEqualTo("Allergy: peanuts");
		fx.post(owner, base + future + "/cancel", Map.of("reason", "Kitchen closed")).expectStatus().isOk();
		UUID done = bk.seed(v, t1, c, Instant.now().minus(30, ChronoUnit.MINUTES), 90, "CONFIRMED");
		fx.post(owner, base + done + "/complete", null).expectStatus().isOk();
		UUID missed = bk.seed(v, t2, c, Instant.now().minus(30, ChronoUnit.MINUTES), 90, "CONFIRMED");
		fx.post(owner, base + missed + "/no-show", null).expectStatus().isOk();

		Map<String, Object> page = fx.get(fx.admin(), "/api/v1/admin/audit-events?restaurantId=" + v.id() + "&size=100")
				.expectStatus().isOk().returnResult(Map.class).getResponseBody();
		List<Map<String, Object>> events = ((List<Map<String, Object>>) page.get("items")).stream()
				.filter(e -> !List.of("RESTAURANT_CREATED", "RESTAURANT_SUBMITTED", "RESTAURANT_APPROVED", "HOURS_UPDATED")
						.contains(e.get("action")))
				.toList();
		assertThat(events).extracting(e -> e.get("action")).containsExactlyInAnyOrder("BOOKING_SETTINGS_UPDATED",
				"TABLE_CREATED", "TABLE_CREATED", "TABLE_CREATED", "TABLE_UPDATED", "TABLE_DELETED",
				"RESERVATION_CANCELLED", "RESERVATION_COMPLETED", "RESERVATION_NO_SHOW");
		assertThat(events).allSatisfy(e -> {
			assertThat(e).containsEntry("actorUserId", owner.userId().toString())
					.containsEntry("actorRole", "RESTAURANT_OWNER").containsEntry("restaurantId", v.id().toString());
			assertThat(e.get("targetId")).isNotNull();
			assertThat(e.get("occurredAt")).isNotNull();
		});
		Map<String, Object> cancelled = events.stream().filter(e -> e.get("action").equals("RESERVATION_CANCELLED"))
				.findFirst().orElseThrow();
		assertThat(cancelled).containsEntry("targetType", "RESERVATION").containsEntry("targetId", future);
		assertThat((Map<String, Object>) cancelled.get("details")).isEqualTo(
				Map.of("from", "CONFIRMED", "to", "CANCELLED", "reason", "Kitchen closed"));
		assertThat(fx.auditCount(v.id())).isEqualTo(before + events.size());

		String details = jdbc.queryForObject("SELECT string_agg(details::text, ' ') FROM audit_events "
				+ "WHERE restaurant_id = ?", String.class, v.id());
		assertThat(details).doesNotContain("Sokha", "+85599112233", "peanuts", c.email());
		// Customer actions (booking) are recorded on the reservation, not in the operator audit log.
		assertThat(jdbc.queryForObject("SELECT count(*) FROM audit_events WHERE actor_user_id = ?", Integer.class,
				c.userId())).isZero();
	}
}
