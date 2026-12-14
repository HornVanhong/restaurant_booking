package com.restaurantbooking.api.admin;

import static org.assertj.core.api.Assertions.assertThat;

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
class AdminStatisticsIT {

	private static final String STATISTICS = "/api/v1/admin/statistics";

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private static Map<String, Object> read(Restaurants fx, String query) {
		return fx.get(fx.admin(), STATISTICS + query).expectStatus().isOk().returnResult(Map.class).getResponseBody();
	}

	@Test // TC-160
	void countsByRoleAndStatusForARange() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue venue = bk.venue(4);
		UUID table = jdbc.queryForObject("SELECT id FROM dining_tables WHERE restaurant_id = ?", UUID.class, venue.id());
		TestApi.Session customer = fx.customer();
		// Days no other test uses: Phnom Penh 2019-05-01, from its first to its last minute.
		jdbc.update("UPDATE users SET created_at = '2019-04-30T17:00:00Z' WHERE id = ?", customer.userId());
		jdbc.update("UPDATE users SET created_at = '2019-05-01T16:59:00Z' WHERE id = ?", venue.owner().userId());
		jdbc.update("UPDATE restaurants SET created_at = '2019-05-01T05:00:00Z' WHERE id = ?", venue.id());
		for (String[] row : new String[][] { { "05:00", "CONFIRMED" }, { "07:00", "CANCELLED" }, { "09:00", "COMPLETED" } }) {
			bk.seed(venue, table, customer, java.time.Instant.parse("2019-05-01T" + row[0] + ":00Z"), 60, row[1]);
		}

		Map<String, Object> day = read(fx, "?from=2019-05-01&to=2019-05-01");

		Restaurants.assertKeys(day, "from", "to", "users", "restaurants", "reservations");
		assertThat((Map<String, Object>) day.get("users")).containsExactly(Map.entry("CUSTOMER", 1),
				Map.entry("RESTAURANT_OWNER", 1), Map.entry("ADMIN", 0), Map.entry("total", 2));
		assertThat((Map<String, Object>) day.get("restaurants")).containsEntry("APPROVED", 1).containsEntry("DRAFT", 0)
				.containsEntry("total", 1);
		assertThat((Map<String, Object>) day.get("reservations")).containsExactly(Map.entry("CONFIRMED", 1),
				Map.entry("CANCELLED", 1), Map.entry("COMPLETED", 1), Map.entry("NO_SHOW", 0), Map.entry("total", 3));

		Map<String, Object> empty = read(fx, "?from=2001-01-01&to=2001-12-31");
		assertThat((Map<String, Object>) empty.get("users")).containsEntry("total", 0);
		assertThat((Map<String, Object>) empty.get("reservations")).containsEntry("total", 0);

		Map<String, Object> all = read(fx, "");
		assertThat((Map<String, Object>) all.get("users")).containsEntry("total",
				jdbc.queryForObject("SELECT count(*) FROM users WHERE status <> 'DELETED'", Integer.class));
		assertThat((Map<String, Object>) all.get("reservations")).containsEntry("total",
				jdbc.queryForObject("SELECT count(*) FROM reservations", Integer.class));
	}

	@Test // TC-215 (CR-002)
	void deletedAccountsAreNotCounted() {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi.Session customer = fx.customer();
		// A day no other test uses.
		jdbc.update("UPDATE users SET created_at = '2018-03-01T05:00:00Z' WHERE id = ?", customer.userId());
		String day = "?from=2018-03-01&to=2018-03-01";
		assertThat((Map<String, Object>) read(fx, day).get("users")).containsEntry("CUSTOMER", 1).containsEntry("total", 1);
		int total = (int) ((Map<String, Object>) read(fx, "").get("users")).get("total");

		fx.post(fx.admin(), "/api/v1/admin/users/" + customer.userId() + "/delete", null).expectStatus().isNoContent();

		assertThat((Map<String, Object>) read(fx, day).get("users")).containsEntry("CUSTOMER", 0).containsEntry("total", 0);
		assertThat((Map<String, Object>) read(fx, "").get("users")).containsEntry("total", total - 1);
	}

	@Test // TC-161
	void refusesInvalidRangesAndCarriesNoPersonalData() {
		Restaurants fx = new Restaurants(client, jdbc);
		for (String query : new String[] { "?from=2027-01-01", "?to=2027-01-01", "?from=2027-01-02&to=2027-01-01",
				"?from=01/01/2027&to=2027-01-02", "?from=2027-02-30&to=2027-03-01", "?zone=UTC" }) {
			fx.get(fx.admin(), STATISTICS + query).expectStatus().isBadRequest();
		}
		String json = fx.get(fx.admin(), STATISTICS).expectStatus().isOk().expectBody(String.class).returnResult()
				.getResponseBody();
		assertThat(json).doesNotContain("@").doesNotContainPattern("[0-9a-f]{8}-[0-9a-f]{4}-");
	}
}
