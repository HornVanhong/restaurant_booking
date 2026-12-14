package com.restaurantbooking.api.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class AdminAuthorizationIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-156
	void onlyAdministratorsReachTheNewEndpoints() {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi.Session customer = fx.customer();
		TestApi.Session owner = fx.owner();
		TestApi.Session victim = fx.customer();
		UUID any = UUID.randomUUID();
		List<String> reads = List.of("/users", "/users/" + victim.userId(), "/reservations", "/statistics", "/audit-events",
				"/restaurants/" + any + "/content");
		Map<String, Object> writes = Map.of(
				"/users", Map.of("email", TestApi.uniqueEmail(), "displayName", "X"),
				"/users/" + victim.userId() + "/suspend", Map.of("reason", "x"),
				"/users/" + victim.userId() + "/reactivate", Map.of(),
				"/users/" + victim.userId() + "/password-reset", Map.of(),
				"/reservations/" + any + "/cancel", Map.of("reason", "x"));
		long users = count("users");
		long events = count("audit_events");

		for (TestApi.Session session : new TestApi.Session[] { customer, owner, null }) {
			int expected = session == null ? 401 : 403;
			for (String path : reads) {
				fx.get(session, "/api/v1/admin" + path).expectStatus().isEqualTo(expected);
			}
			writes.forEach((path, body) -> fx.post(session, "/api/v1/admin" + path, body).expectStatus().isEqualTo(expected));
		}

		assertThat(count("users")).isEqualTo(users);
		assertThat(count("audit_events")).isEqualTo(events);
		assertThat(jdbc.queryForObject("SELECT status FROM users WHERE id = ?", String.class, victim.userId()))
				.isEqualTo("ACTIVE");
	}

	private long count(String table) {
		return jdbc.queryForObject("SELECT count(*) FROM " + table, Long.class);
	}
}
