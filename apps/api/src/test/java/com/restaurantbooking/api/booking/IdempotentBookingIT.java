package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Call;
import com.restaurantbooking.api.support.Bookings.Result;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
@SuppressWarnings("unchecked")
class IdempotentBookingIT {

	@LocalServerPort
	private int port;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private RestTestClient.ResponseSpec book(TestApi.Session c, Venue v, String start, int party, String key) {
		return client.post().uri("/api/v1/restaurants/" + v.slug() + "/reservations")
				.header("Authorization", c.bearer()).header("Idempotency-Key", key)
				.contentType(MediaType.APPLICATION_JSON).body(Map.of("startsAt", start, "partySize", party)).exchange();
	}

	@Test // TC-083
	void idempotencyKeyReplaysTheOriginalReservation() throws Exception {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue(4, 4);
		String start = Bookings.at(v, Bookings.date(v, 3), "18:00");
		TestApi.Session c = bk.fx().customer();
		String key = "key-" + Restaurants.token();

		Map<String, Object> first = book(c, v, start, 2, key).expectStatus().isCreated().returnResult(Map.class).getResponseBody();
		Map<String, Object> replay = book(c, v, start, 2, key).expectStatus().isOk().returnResult(Map.class).getResponseBody();
		assertThat(replay.get("id")).isEqualTo(first.get("id"));
		assertThat(bk.liveCount(v.id())).isEqualTo(1);
		book(c, v, start, 3, key).expectStatus().isEqualTo(422).expectBody().jsonPath("$.code")
				.isEqualTo("IDEMPOTENCY_KEY_REUSED");
		book(c, v, start, 2, "bad key!").expectStatus().isBadRequest().expectBody().jsonPath("$.errors[0].field")
				.isEqualTo("Idempotency-Key");
		// The key belongs to the customer: another customer may use the same key for their own booking.
		book(bk.fx().customer(), v, start, 2, key).expectStatus().isCreated();

		TestApi.Session c2 = bk.fx().customer();
		String key2 = "key-" + Restaurants.token();
		String start2 = Bookings.at(v, Bookings.date(v, 4), "12:00");
		List<Call> calls = new ArrayList<>();
		for (int i = 0; i < 4; i++) {
			calls.add(Bookings.bookCall(c2, v, start2, 2, key2));
		}
		List<Result> results = Bookings.concurrently(port, calls);
		assertThat(results).extracting(Result::status).containsOnly(201, 200).containsOnlyOnce(201);
		String id = results.stream().filter(r -> r.status() == 201).findFirst().orElseThrow().body()
				.replaceAll(".*\"id\":\"([^\"]+)\".*", "$1");
		assertThat(results).allSatisfy(r -> assertThat(r.body()).contains("\"id\":\"" + id + "\""));
		assertThat(jdbc.queryForObject("SELECT count(*) FROM reservations WHERE customer_user_id = ?", Integer.class,
				c2.userId())).isEqualTo(1);
	}
}
