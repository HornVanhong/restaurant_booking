package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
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
class TableIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-071
	@SuppressWarnings("unchecked")
	void ownerManagesTablesWithValidation() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		String tables = v.ownerBase() + "/tables";

		Map<String, Object> t2 = fx.post(v.owner(), tables, Map.of("label", "T2", "capacity", 2)).expectStatus().isCreated()
				.returnResult(Map.class).getResponseBody();
		Restaurants.assertKeys(t2, "id", "label", "minCapacity", "capacity", "area", "active", "createdAt", "updatedAt");
		assertThat(t2).containsEntry("minCapacity", 1).containsEntry("active", true).containsEntry("area", null);
		Map<String, Object> t4 = fx.post(v.owner(), tables, Map.of("label", "T4", "minCapacity", 3, "capacity", 4, "area", "Terrace"))
				.expectStatus().isCreated().returnResult(Map.class).getResponseBody();
		String t2Id = (String) t2.get("id");
		String t4Id = (String) t4.get("id");

		fx.post(v.owner(), tables, Map.of("label", "t4", "capacity", 2)).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("TABLE_LABEL_TAKEN");
		List<Object[]> invalid = List.of(new Object[] { Map.of("label", "X", "capacity", 0), "capacity" },
				new Object[] { Map.of("label", "X", "capacity", 51), "capacity" },
				new Object[] { Map.of("label", "X", "minCapacity", 5, "capacity", 4), "minCapacity" },
				new Object[] { Map.of("label", " ", "capacity", 2), "label" },
				new Object[] { Map.of("label", "X".repeat(21), "capacity", 2), "label" },
				new Object[] { Map.of("label", "X"), "capacity" });
		for (Object[] c : invalid) {
			fx.post(v.owner(), tables, c[0]).expectStatus().isBadRequest().expectBody()
					.jsonPath("$.errors[0].field").isEqualTo(c[1]);
		}
		fx.post(v.owner(), tables, Map.of("label", "X", "capacity", 2, "restaurantId", UUID.randomUUID()))
				.expectStatus().isBadRequest();

		List<Map<String, Object>> list = fx.get(v.owner(), tables).expectStatus().isOk().returnResult(List.class)
				.getResponseBody();
		assertThat(list).extracting(t -> t.get("label")).containsExactly("T2", "T4");

		Map<String, Object> patch = new HashMap<>();
		patch.put("capacity", 6);
		patch.put("area", null);
		fx.patch(v.owner(), tables + "/" + t4Id, patch).expectStatus().isOk().expectBody()
				.jsonPath("$.capacity").isEqualTo(6).jsonPath("$.area").doesNotExist()
				.jsonPath("$.label").isEqualTo("T4").jsonPath("$.minCapacity").isEqualTo(3);
		fx.patch(v.owner(), tables + "/" + t2Id, Map.of("label", "t4")).expectStatus().isEqualTo(409);
		fx.patch(v.owner(), tables + "/" + t4Id, Map.of("minCapacity", 7)).expectStatus().isBadRequest();
		fx.patch(v.owner(), tables + "/" + t2Id, Map.of("active", false)).expectStatus().isOk().expectBody()
				.jsonPath("$.active").isEqualTo(false);

		// Tenant isolation: another owner, and a table id of another restaurant under this owner's path.
		TestApi.Session other = fx.owner();
		fx.get(other, tables).expectStatus().isNotFound();
		fx.patch(other, tables + "/" + t4Id, Map.of("capacity", 2)).expectStatus().isNotFound();
		fx.delete(other, tables + "/" + t4Id).expectStatus().isNotFound();
		Venue w = bk.venue();
		UUID foreign = bk.table(w, "W1", 1, 2);
		fx.patch(v.owner(), tables + "/" + foreign, Map.of("capacity", 3)).expectStatus().isNotFound();
		assertThat(jdbc.queryForObject("SELECT capacity FROM dining_tables WHERE id = ?", Integer.class, foreign))
				.isEqualTo(2);

		// Limit: 200 tables per restaurant.
		Instant now = Instant.now();
		for (int i = 0; i < 198; i++) {
			jdbc.update("INSERT INTO dining_tables (id, restaurant_id, label, min_capacity, capacity, area, active, "
					+ "version, created_at, updated_at) VALUES (?, ?, ?, 1, 2, NULL, true, 0, ?, ?)", UUID.randomUUID(),
					v.id(), "L" + i, java.sql.Timestamp.from(now), java.sql.Timestamp.from(now));
		}
		fx.post(v.owner(), tables, Map.of("label", "Extra", "capacity", 2)).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("TABLE_LIMIT_REACHED");
	}

	@Test // TC-072
	@SuppressWarnings("unchecked")
	void deactivatingKeepsReservationsAndUsedTablesCannotBeDeleted() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		UUID t4 = bk.table(v, "T4", 1, 4);
		UUID spare = bk.table(v, "Spare", 1, 4);
		TestApi.Session customer = fx.customer();
		UUID past = bk.seed(v, t4, customer, Instant.now().minus(2, ChronoUnit.DAYS), 90, "COMPLETED");
		UUID future = bk.seed(v, t4, customer, Instant.now().plus(5, ChronoUnit.DAYS), 90, "CONFIRMED");
		String snapshot = "SELECT status || table_id || starts_at || ends_at FROM reservations WHERE id IN (?, ?) ORDER BY id";
		List<String> before = jdbc.queryForList(snapshot, String.class, past, future);

		fx.patch(v.owner(), v.ownerBase() + "/tables/" + t4, Map.of("active", false)).expectStatus().isOk();
		assertThat(jdbc.queryForList(snapshot, String.class, past, future)).isEqualTo(before);

		fx.delete(v.owner(), v.ownerBase() + "/tables/" + t4).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("TABLE_IN_USE");
		fx.delete(v.owner(), v.ownerBase() + "/tables/" + spare).expectStatus().isNoContent();
		List<Map<String, Object>> list = fx.get(v.owner(), v.ownerBase() + "/tables").expectStatus().isOk()
				.returnResult(List.class).getResponseBody();
		assertThat(list).singleElement().satisfies(t -> assertThat(t).containsEntry("label", "T4")
				.containsEntry("active", false));

		// The inactive table is never offered.
		assertThat(bk.availableTimes(v, Bookings.date(v, 3), 2)).isEmpty();
		fx.get(null, "/api/v1/restaurants/" + v.slug()).expectStatus().isOk().expectBody()
				.jsonPath("$.booking.bookable").isEqualTo(false);
	}
}
