package com.restaurantbooking.api.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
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
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class ConcurrentRefreshIT {

	private static final int PARALLEL = 8;

	@LocalServerPort
	private int port;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-016
	void sameTokenRefreshedConcurrentlyLeavesOneUsableToken() throws Exception {
		TestApi.Session session = new TestApi(client, jdbc).register("CUSTOMER");
		HttpClient http = HttpClient.newHttpClient();
		HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/refresh"))
				.header("Cookie", TestApi.REFRESH_COOKIE + "=" + session.refreshToken())
				.header(TestApi.CSRF_HEADER, "1")
				.POST(HttpRequest.BodyPublishers.noBody())
				.build();

		CountDownLatch start = new CountDownLatch(1);
		List<Future<Integer>> results = new ArrayList<>();
		try (ExecutorService pool = Executors.newFixedThreadPool(PARALLEL)) {
			for (int i = 0; i < PARALLEL; i++) {
				results.add(pool.submit(() -> {
					start.await();
					return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
				}));
			}
			start.countDown();
			List<Integer> statuses = new ArrayList<>();
			for (Future<Integer> f : results) {
				statuses.add(f.get());
			}
			// Within the grace period every request is answered, but each answer retires the one before it.
			assertThat(statuses).containsOnly(200);
			assertThat(jdbc.queryForObject(
					"SELECT count(*) FROM refresh_tokens WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL",
					Integer.class, session.userId())).isEqualTo(1);
		}
	}
}
