package com.restaurantbooking.api.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.ZoneId;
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
@SuppressWarnings("unchecked")
class AdminRestaurantContentIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-157
	void showsEverythingOfARestaurantAwaitingReview() {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi.Session owner = fx.owner();
		String name = "Pending " + Restaurants.token();
		UUID id = fx.completeDraft(owner, name, fx.cuisine(fx.admin(), "Review " + Restaurants.token()));
		String base = "/api/v1/owner/restaurants/" + id;
		fx.upload(owner, id, Images.jpeg(), "a.jpg", MediaType.IMAGE_JPEG, "Dining room").expectStatus().isCreated();
		LocalDate closed = LocalDate.now(ZoneId.of("Asia/Phnom_Penh")).plusDays(5);
		fx.put(owner, base + "/hours/exceptions/" + closed, Map.of("closed", true)).expectStatus().isOk();
		Map<?, ?> section = fx.post(owner, base + "/menu/sections", Map.of("name", "Mains", "visible", false))
				.expectStatus().isCreated().returnResult(Map.class).getResponseBody();
		fx.post(owner, base + "/menu/sections/" + section.get("id") + "/items",
				Map.of("name", "Secret dish", "visible", false, "price", Map.of("amount", "3.00", "currency", "USD")))
				.expectStatus().isCreated();
		fx.post(owner, base + "/submit", null).expectStatus().isOk();

		Map<String, Object> content = fx.get(fx.admin(), "/api/v1/admin/restaurants/" + id + "/content").expectStatus()
				.isOk().returnResult(Map.class).getResponseBody();

		Restaurants.assertKeys(content, "images", "weeklyHours", "exceptions", "menu");
		assertThat((List<Map<String, Object>>) content.get("images")).singleElement()
				.satisfies(i -> assertThat(i).containsEntry("altText", "Dining room"));
		assertThat((List<Object>) content.get("weeklyHours")).hasSize(2);
		assertThat((List<Map<String, Object>>) content.get("exceptions")).singleElement()
				.satisfies(e -> assertThat(e).containsEntry("date", closed.toString()).containsEntry("closed", true));
		assertThat(content.get("menu").toString()).contains("Secret dish");
		fx.get(fx.admin(), "/api/v1/admin/restaurants/" + UUID.randomUUID() + "/content").expectStatus().isNotFound();
	}
}
