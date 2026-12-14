package com.restaurantbooking.api.restaurant;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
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
class PublicDetailIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Restaurants fx;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
	}

	@Test // TC-053
	@SuppressWarnings("unchecked")
	void publicDetailContainsProfileLocationHoursImagesAndNoPrivateData() {
		TestApi.Session owner = fx.owner();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID cuisine = fx.cuisine(admin, "Detail " + token);
		UUID id = fx.approved(owner, admin, "Detail " + token, cuisine);
		String base = "/api/v1/owner/restaurants/" + id;
		fx.patch(owner, base, Map.of("website", "https://example.com/menu", "address",
				Map.of("line", "12 Street 240", "locality", "Daun Penh", "province", "KH-12", "latitude", 11.5564,
						"longitude", 104.9282))).expectStatus().isOk();
		LocalDate today = LocalDate.now(ZoneId.of("Asia/Phnom_Penh"));
		fx.put(owner, base + "/hours/exceptions/" + today.plusDays(10), Map.of("closed", true, "note", "Holiday"))
				.expectStatus().isOk();
		fx.put(owner, base + "/hours/exceptions/" + today.plusDays(100), Map.of("closed", true)).expectStatus().isOk();
		fx.upload(owner, id, Images.jpeg(), "a.jpg", MediaType.IMAGE_JPEG, "Dining room").expectStatus().isCreated();
		fx.upload(owner, id, Images.png(), "b.png", MediaType.IMAGE_PNG, "Terrace").expectStatus().isCreated();

		Map<String, Object> detail = fx.get(null, "/api/v1/restaurants/" + fx.slug(id)).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();

		Restaurants.assertKeys(detail, "id", "slug", "name", "priceLevel", "province", "locality", "cuisines",
				"coverImage", "description", "phone", "website", "timeZone", "address", "images", "openingHours",
				"booking"); // "booking" added by SPEC-003 §2.10 (TC-097)
		Restaurants.assertKeys((Map<?, ?>) detail.get("address"), "line", "locality", "province", "latitude", "longitude");
		assertThat(detail.get("website")).isEqualTo("https://example.com/menu");
		assertThat(detail.get("timeZone")).isEqualTo("Asia/Phnom_Penh");
		assertThat((List<Map<String, Object>>) detail.get("cuisines")).singleElement()
				.satisfies(c -> assertThat(c.get("id")).isEqualTo(cuisine.toString()));

		List<Map<String, Object>> images = (List<Map<String, Object>>) detail.get("images");
		assertThat(images).hasSize(2);
		Restaurants.assertKeys(images.get(0), "url", "altText", "cover");
		assertThat(images.get(0)).containsEntry("altText", "Dining room").containsEntry("cover", true);
		assertThat(((Map<?, ?>) detail.get("coverImage")).get("url")).isEqualTo(images.get(0).get("url"));

		Map<String, Object> hours = (Map<String, Object>) detail.get("openingHours");
		assertThat((List<Map<String, Object>>) hours.get("weekly")).containsExactly(
				Map.of("day", 1, "opens", "11:00", "closes", "22:00"), Map.of("day", 5, "opens", "17:00", "closes", "23:00"));
		assertThat((List<Map<String, Object>>) hours.get("exceptions")).containsExactly(Map.of("date",
				today.plusDays(10).toString(), "closed", true, "intervals", List.of(), "note", "Holiday"));

		String raw = fx.get(null, "/api/v1/restaurants/" + fx.slug(id)).returnResult(String.class).getResponseBody();
		assertThat(raw).doesNotContain("status", "statusReason", "owner", "version", owner.email(),
				owner.userId().toString());
	}

	@Test // TC-054
	void nonPublicAndUnknownRestaurantsGetTheSameNotFound() {
		TestApi.Session owner = fx.owner();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID cuisine = fx.cuisine(admin, "Hidden " + token);
		UUID draft = fx.completeDraft(owner, "Hidden draft " + token, cuisine);
		UUID pending = fx.completeDraft(owner, "Hidden pending " + token, cuisine);
		fx.post(owner, "/api/v1/owner/restaurants/" + pending + "/submit", null).expectStatus().isOk();
		UUID rejected = fx.completeDraft(owner, "Hidden rejected " + token, cuisine);
		fx.post(owner, "/api/v1/owner/restaurants/" + rejected + "/submit", null).expectStatus().isOk();
		fx.post(admin, "/api/v1/admin/restaurants/" + rejected + "/reject", Map.of("reason", "x")).expectStatus().isOk();
		UUID suspended = fx.approved(owner, admin, "Hidden suspended " + token, cuisine);
		fx.post(admin, "/api/v1/admin/restaurants/" + suspended + "/suspend", Map.of("reason", "x")).expectStatus().isOk();

		Map<String, Object> unknown = notFound("/api/v1/restaurants/no-such-" + token);
		for (UUID id : List.of(draft, pending, rejected, suspended)) {
			for (String suffix : List.of("", "/menu")) {
				assertThat(notFound("/api/v1/restaurants/" + fx.slug(id) + suffix)).isEqualTo(unknown);
			}
		}
		assertThat(notFound("/api/v1/restaurants/no-such-" + token + "/menu")).isEqualTo(unknown);
	}

	/** The 404 body without {@code instance}, which echoes the request path. */
	private Map<String, Object> notFound(String path) {
		Map<String, Object> body = new HashMap<>(client.get().uri(path).exchange().expectStatus().isNotFound()
				.returnResult(Map.class).getResponseBody());
		body.remove("instance");
		return body;
	}
}
