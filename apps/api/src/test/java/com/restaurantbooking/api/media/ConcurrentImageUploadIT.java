package com.restaurantbooking.api.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Images;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class ConcurrentImageUploadIT {

	private static final int PARALLEL = 4;

	@LocalServerPort
	private int port;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-069
	void concurrentUploadsCannotExceedTheImageLimit() throws Exception {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi.Session owner = fx.owner();
		UUID restaurant = fx.create(owner, Map.of("name", "Race images " + Restaurants.token()));
		for (int i = 0; i < ImageService.MAX_IMAGES - 2; i++) {
			fx.upload(owner, restaurant, Images.png(), "p.png", MediaType.IMAGE_PNG, "Photo " + i).expectStatus().isCreated();
		}

		String boundary = "----rb" + UUID.randomUUID();
		HttpRequest request = HttpRequest.newBuilder(
				URI.create("http://localhost:" + port + "/api/v1/owner/restaurants/" + restaurant + "/images"))
				.header("Authorization", owner.bearer())
				.header("Content-Type", "multipart/form-data; boundary=" + boundary)
				.POST(HttpRequest.BodyPublishers.ofByteArray(multipart(boundary, Images.jpeg())))
				.build();
		HttpClient http = HttpClient.newHttpClient();
		CountDownLatch start = new CountDownLatch(1);
		List<Future<Integer>> futures = new ArrayList<>();
		try (ExecutorService pool = Executors.newFixedThreadPool(PARALLEL)) {
			for (int i = 0; i < PARALLEL; i++) {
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
			assertThat(statuses).filteredOn(s -> s == 201).hasSize(2);
			assertThat(statuses).filteredOn(s -> s != 201).containsOnly(409);
		}
		assertThat(jdbc.queryForObject("SELECT count(*) FROM restaurant_images WHERE restaurant_id = ?", Integer.class,
				restaurant)).isEqualTo(ImageService.MAX_IMAGES);
	}

	private static byte[] multipart(String boundary, byte[] file) throws Exception {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		out.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"altText\"\r\n\r\nConcurrent\r\n")
				.getBytes(StandardCharsets.UTF_8));
		out.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"c.jpg\"\r\n"
				+ "Content-Type: image/jpeg\r\n\r\n").getBytes(StandardCharsets.UTF_8));
		out.write(file);
		out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
		return out.toByteArray();
	}
}
