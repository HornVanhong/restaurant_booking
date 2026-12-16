package com.restaurantbooking.api.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
@SuppressWarnings("unchecked")
class AdminReservationsIT {

	private static final String RESERVATIONS = "/api/v1/admin/reservations";
	private static final String LOS_ANGELES = "America/Los_Angeles";

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@LocalServerPort
	private int port;

	private static Instant at(String local, String zone) {
		return LocalDateTime.parse(local).atZone(ZoneId.of(zone)).toInstant();
	}

	private static List<Map<String, Object>> list(Restaurants fx, String query) {
		return (List<Map<String, Object>>) fx.get(fx.admin(), RESERVATIONS + query).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody().get("items");
	}

	private static List<Object> ids(List<Map<String, Object>> items) {
		return items.stream().map(i -> i.get("id")).toList();
	}

	@Test // TC-158
	void listsAllRestaurantsByTheirOwnCalendarAndByReference() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue east = bk.venue(4);
		Venue west = bk.venue(LOS_ANGELES, "10:00", "23:59");
		UUID eastTable = jdbc.queryForObject("SELECT id FROM dining_tables WHERE restaurant_id = ?", UUID.class, east.id());
		UUID westTable = bk.table(west, "W1", 1, 4);
		TestApi.Session customer = fx.customer();
		// Both on 2032-03-10 where they are, although the second is 2032-03-11 in Phnom Penh.
		UUID early = bk.seed(east, eastTable, customer, at("2032-03-10T00:30", Bookings.PHNOM_PENH), 60, "CONFIRMED");
		UUID late = bk.seed(west, westTable, customer, at("2032-03-10T23:30", LOS_ANGELES), 20, "CONFIRMED");
		bk.seed(east, eastTable, customer, at("2032-03-11T00:30", Bookings.PHNOM_PENH), 60, "CANCELLED");

		List<Map<String, Object>> day = list(fx, "?from=2032-03-10&to=2032-03-10");

		assertThat(ids(day)).containsExactly(early.toString(), late.toString());
		Restaurants.assertKeys(day.get(1), "id", "reference", "restaurant", "startsAt", "endsAt", "localDate", "localTime",
				"partySize", "status", "guestName", "cancelledBy", "source");
		assertThat(day.get(1)).containsEntry("localDate", "2032-03-10").containsEntry("localTime", "23:30")
				.containsEntry("guestName", "Seeded Guest");
		assertThat((Map<String, Object>) day.get(1).get("restaurant")).containsEntry("timeZone", LOS_ANGELES);
		assertThat(ids(list(fx, "?from=2032-03-10&to=2032-03-11&restaurantId=" + west.id()))).containsExactly(late.toString());
		assertThat(list(fx, "?from=2032-03-10&to=2032-03-11&status=CANCELLED")).hasSize(1);
		String reference = (String) day.get(0).get("reference");
		assertThat(ids(list(fx, "?reference=" + reference.toLowerCase()))).containsExactly(early.toString());
		assertThat(list(fx, "?reference=ZZZZZZZZ")).isEmpty();

		fx.get(fx.admin(), RESERVATIONS + "?from=2032-03-01&to=2032-04-01").expectStatus().isBadRequest(); // 32 days
		fx.get(fx.admin(), RESERVATIONS + "?from=2032-03-01&to=2032-03-31").expectStatus().isOk();
		fx.get(fx.admin(), RESERVATIONS + "?from=2032-03-02&to=2032-03-01").expectStatus().isBadRequest();
		fx.get(fx.admin(), RESERVATIONS + "?from=2032-02-30").expectStatus().isBadRequest();
		fx.get(fx.admin(), RESERVATIONS + "?phone=1").expectStatus().isBadRequest();
		fx.get(fx.admin(), RESERVATIONS).expectStatus().isOk();
	}

	@Test // TC-159
	void cancelsAsThePlatformAndFreesTheTable() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue venue = bk.venue(4);
		TestApi.Session customer = fx.customer();
		String startsAt = Bookings.at(venue, Bookings.date(venue, 4), "12:00");
		UUID future = bk.bookOk(customer, venue, startsAt, 2);
		String path = RESERVATIONS + "/" + future + "/cancel";

		fx.post(fx.admin(), path, Map.of("reason", " ")).expectStatus().isBadRequest();
		Map<?, ?> cancelled = fx.post(fx.admin(), path, Map.of("reason", "Kitchen closed")).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		assertThat((Map<String, Object>) cancelled).containsEntry("status", "CANCELLED").containsEntry("cancelledBy", "ADMIN");
		fx.get(customer, "/api/v1/me/reservations/" + future).expectStatus().isOk().expectBody()
				.jsonPath("$.cancelledBy").isEqualTo("ADMIN").jsonPath("$.cancellationReason").isEqualTo("Kitchen closed");
		fx.post(fx.admin(), path, Map.of("reason", "again")).expectStatus().isOk();
		assertThat(jdbc.queryForList("SELECT actor_role || ' ' || (details->>'reason') FROM audit_events "
				+ "WHERE target_id = ? AND action = 'RESERVATION_CANCELLED'", String.class, future))
				.containsExactly("ADMIN Kitchen closed");
		bk.book(fx.customer(), venue, startsAt, 2).expectStatus().isCreated(); // the table is free again

		UUID table = jdbc.queryForObject("SELECT id FROM dining_tables WHERE restaurant_id = ?", UUID.class, venue.id());
		UUID started = bk.seed(venue, table, customer, Instant.now().minusSeconds(600), 60, "CONFIRMED");
		UUID done = bk.seed(venue, table, customer, at("2020-01-01T12:00", Bookings.PHNOM_PENH), 60, "COMPLETED");
		for (UUID id : List.of(started, done)) {
			fx.post(fx.admin(), RESERVATIONS + "/" + id + "/cancel", Map.of("reason", "late")).expectStatus()
					.isEqualTo(409).expectBody().jsonPath("$.code").isEqualTo("INVALID_STATUS_TRANSITION");
		}
		fx.post(fx.admin(), RESERVATIONS + "/" + UUID.randomUUID() + "/cancel", Map.of("reason", "x")).expectStatus()
				.isNotFound();
	}

	@Test // TC-159
	void anOwnerAndAnAdministratorCancellingAtOnceMakeOneChange() throws Exception {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue venue = bk.venue(4);
		UUID id = bk.bookOk(fx.customer(), venue, Bookings.at(venue, Bookings.date(venue, 4), "12:00"), 2);

		List<Bookings.Result> results = Bookings.concurrently(port, List.of(
				new Bookings.Call("POST", RESERVATIONS + "/" + id + "/cancel", fx.admin().bearer(), "{\"reason\":\"a\"}", null),
				new Bookings.Call("POST", venue.ownerBase() + "/reservations/" + id + "/cancel", venue.owner().bearer(),
						"{\"reason\":\"b\"}", null)));

		assertThat(results).extracting(Bookings.Result::status).containsExactly(200, 200);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM audit_events WHERE target_id = ?", Integer.class, id)).isOne();
	}
}
