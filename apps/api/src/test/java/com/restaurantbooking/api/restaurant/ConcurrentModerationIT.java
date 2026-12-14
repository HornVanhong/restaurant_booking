package com.restaurantbooking.api.restaurant;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class ConcurrentModerationIT {

	@LocalServerPort
	private int port;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-042
	void concurrentApproveAndRejectHaveExactlyOneWinner() throws Exception {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi.Session owner = fx.owner();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID id = fx.completeDraft(owner, "Race " + token, fx.cuisine(admin, "Race " + token));
		fx.post(owner, "/api/v1/owner/restaurants/" + id + "/submit", null).expectStatus().isOk();

		HttpClient http = HttpClient.newHttpClient();
		List<HttpRequest> requests = List.of(
				request(admin, id, "approve", "{}"), request(admin, id, "reject", "{\"reason\":\"Duplicate listing\"}"),
				request(admin, id, "approve", "{}"), request(admin, id, "reject", "{\"reason\":\"Duplicate listing\"}"));
		CountDownLatch start = new CountDownLatch(1);
		List<Future<Integer>> futures = new ArrayList<>();
		try (ExecutorService pool = Executors.newFixedThreadPool(requests.size())) {
			for (HttpRequest request : requests) {
				futures.add(pool.submit(() -> {
					start.await();
					return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
				}));
			}
			start.countDown();
			List<Integer> statuses = new ArrayList<>();
			for (Future<Integer> f : futures) {
				statuses.add(f.get());
			}
			assertThat(statuses).filteredOn(s -> s == 200).hasSize(1);
			assertThat(statuses).filteredOn(s -> s != 200).containsOnly(409);
		}
		assertThat(fx.status(id)).isIn("APPROVED", "REJECTED");
		assertThat(jdbc.queryForObject("SELECT count(*) FROM audit_events WHERE restaurant_id = ? AND action IN "
				+ "('RESTAURANT_APPROVED', 'RESTAURANT_REJECTED')", Integer.class, id)).isEqualTo(1);
	}

	private HttpRequest request(TestApi.Session admin, UUID id, String action, String json) {
		return HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/admin/restaurants/" + id + "/" + action))
				.header("Authorization", admin.bearer()).header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(json)).build();
	}
}
