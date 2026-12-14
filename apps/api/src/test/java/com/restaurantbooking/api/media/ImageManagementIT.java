package com.restaurantbooking.api.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Images;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class ImageManagementIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-066
	@SuppressWarnings("unchecked")
	void imagesAreReorderedCoverIsMaintainedAndRemovedFilesAreGone() {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi.Session owner = fx.owner();
		UUID restaurant = fx.create(owner, Map.of("name", "Gallery " + Restaurants.token()));
		String base = "/api/v1/owner/restaurants/" + restaurant + "/images";
		Map<?, ?> first = upload(fx, owner, restaurant, "First");
		Map<?, ?> second = upload(fx, owner, restaurant, "Second");
		Map<?, ?> third = upload(fx, owner, restaurant, "Third");
		String a = (String) first.get("id");
		String b = (String) second.get("id");
		String c = (String) third.get("id");

		List<Map<String, Object>> ordered = fx.put(owner, base + "/order", Map.of("ids", List.of(c, a, b)))
				.expectStatus().isOk().returnResult(List.class).getResponseBody();
		assertThat(ordered).extracting(i -> i.get("id")).containsExactly(c, a, b);
		fx.put(owner, base + "/order", Map.of("ids", List.of(c, a))).expectStatus().isBadRequest();

		List<Map<String, Object>> afterCover = fx.post(owner, base + "/" + b + "/cover", null).expectStatus().isOk()
				.returnResult(List.class).getResponseBody();
		assertThat(afterCover).filteredOn(i -> Boolean.TRUE.equals(i.get("cover"))).extracting(i -> i.get("id"))
				.containsExactly(b);

		fx.patch(owner, base + "/" + c, Map.of("altText", "Riverside terrace")).expectStatus().isOk()
				.expectBody().jsonPath("$.altText").isEqualTo("Riverside terrace");

		// Removing the cover promotes the image with the lowest position (c).
		String coverUrl = (String) second.get("url");
		fx.delete(owner, base + "/" + b).expectStatus().isNoContent();
		List<Map<String, Object>> remaining = fx.get(owner, base).expectStatus().isOk().returnResult(List.class)
				.getResponseBody();
		assertThat(remaining).extracting(i -> i.get("id")).containsExactly(c, a);
		assertThat(remaining.get(0).get("cover")).isEqualTo(true);
		assertThat(remaining.get(1).get("cover")).isEqualTo(false);
		client.get().uri(coverUrl).exchange().expectStatus().isNotFound();

		for (String key : List.of("x.jpg", "..%2F..%2Fetc%2Fpasswd", UUID.randomUUID() + ".gif",
				UUID.randomUUID() + ".jpg")) {
			int status = client.get().uri("/api/v1/media/" + key).exchange().returnResult(String.class).getStatus().value();
			assertThat(status).as(key).isIn(400, 404);
		}
	}

	private static Map<?, ?> upload(Restaurants fx, TestApi.Session owner, UUID restaurant, String alt) {
		return fx.upload(owner, restaurant, Images.jpeg(), "a.jpg", MediaType.IMAGE_JPEG, alt).expectStatus().isCreated()
				.returnResult(Map.class).getResponseBody();
	}
}
