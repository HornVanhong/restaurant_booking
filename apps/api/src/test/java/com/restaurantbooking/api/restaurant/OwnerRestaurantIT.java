package com.restaurantbooking.api.restaurant;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.EntityExchangeResult;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class OwnerRestaurantIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Restaurants fx;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
	}

	@Test // TC-037
	void ownerCreatesDraftRestaurantThatTheyOwn() {
		TestApi.Session owner = fx.owner();
		String token = Restaurants.token();

		EntityExchangeResult<Map> result = fx.post(owner, "/api/v1/owner/restaurants", Map.of("name", "Sovann Kitchen " + token))
				.expectStatus().isCreated().returnResult(Map.class);
		Map<?, ?> body = result.getResponseBody();
		UUID id = UUID.fromString((String) body.get("id"));

		assertThat(result.getResponseHeaders().getLocation()).hasToString("/api/v1/owner/restaurants/" + id);
		assertThat(body.get("status")).isEqualTo("DRAFT");
		assertThat(body.get("slug")).isEqualTo("sovann-kitchen-" + token);
		assertThat(body.get("timeZone")).isEqualTo("Asia/Phnom_Penh");
		assertThat(jdbc.queryForObject("SELECT count(*) FROM restaurant_memberships WHERE user_id = ? AND restaurant_id = ? "
				+ "AND role = 'OWNER'", Integer.class, owner.userId(), id)).isEqualTo(1);
		assertThat(jdbc.queryForList("SELECT action, actor_user_id FROM audit_events WHERE restaurant_id = ?", id))
				.singleElement().satisfies(row -> {
					assertThat(row.get("action")).isEqualTo("RESTAURANT_CREATED");
					assertThat(row.get("actor_user_id")).isEqualTo(owner.userId());
				});

		// A name without ASCII letters falls back to "restaurant", then -2, -3, ... (SPEC-002 §2.4).
		UUID khmer = fx.create(owner, Map.of("name", "ម្ហូបខ្មែរ"));
		assertThat(fx.slug(khmer)).matches("restaurant(-\\d+)?");

		// An explicit slug is normalised to lower case.
		UUID explicit = fx.create(owner, Map.of("name", "Explicit " + token, "slug", "My-Place-" + token));
		assertThat(fx.slug(explicit)).isEqualTo("my-place-" + token);
	}

	@Test // TC-043
	void ownerEditsAnApprovedRestaurantAndThePublicProfileShowsIt() {
		TestApi.Session owner = fx.owner();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID cuisine = fx.cuisine(admin, "Edit " + token);
		UUID id = fx.approved(owner, admin, "Before " + token, cuisine);

		Map<String, Object> changes = new HashMap<>();
		changes.put("name", "After " + token);
		changes.put("description", "Secret recipe description " + token);
		changes.put("priceLevel", 4);
		changes.put("address", Map.of("line", "99 Sisowath Quay", "province", "KH-17", "latitude", 13.3633,
				"longitude", 103.8564));
		fx.patch(owner, "/api/v1/owner/restaurants/" + id, changes).expectStatus().isOk()
				.expectBody().jsonPath("$.name").isEqualTo("After " + token).jsonPath("$.status").isEqualTo("APPROVED");

		Map<?, ?> detail = fx.get(null, "/api/v1/restaurants/" + fx.slug(id)).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		assertThat(detail.get("name")).isEqualTo("After " + token);
		assertThat(detail.get("description")).isEqualTo("Secret recipe description " + token);
		assertThat(detail.get("priceLevel")).isEqualTo(4);
		Map<?, ?> address = (Map<?, ?>) detail.get("address");
		assertThat(address.get("line")).isEqualTo("99 Sisowath Quay");
		assertThat(address.get("locality")).isNull();
		assertThat(address.get("province")).isEqualTo(Map.of("code", "KH-17", "name", "Siem Reap"));
		assertThat(((Number) address.get("latitude")).doubleValue()).isEqualTo(13.3633);

		String details = jdbc.queryForObject("SELECT details::text FROM audit_events WHERE restaurant_id = ? "
				+ "AND action = 'RESTAURANT_UPDATED' ORDER BY occurred_at DESC LIMIT 1", String.class, id);
		assertThat(details).contains("name", "description", "priceLevel", "address").doesNotContain("Secret recipe");
	}

	@Test // TC-044
	void invalidProfileInputIsRejectedAndNothingChanges() {
		TestApi.Session owner = fx.owner();
		String token = Restaurants.token();
		UUID id = fx.create(owner, Map.of("name", "Valid " + token));
		UUID other = fx.create(owner, Map.of("name", "Other " + token));
		String path = "/api/v1/owner/restaurants/" + id;

		Map<String, Object> bad = new HashMap<>();
		bad.put("name", "x");
		bad.put("timeZone", "UTC+7");
		bad.put("website", "javascript:alert(1)");
		bad.put("priceLevel", 0);
		bad.put("address", Map.of("line", "1 Road", "province", "kh-12", "latitude", 11.5));
		Map<?, ?> problem = fx.patch(owner, path, bad).expectStatus().isBadRequest().returnResult(Map.class)
				.getResponseBody();
		assertThat(problem.get("code")).isEqualTo("VALIDATION_FAILED");
		assertThat(fields(problem)).contains("name", "timeZone", "website", "priceLevel", "address.province",
				"address.latitude");

		for (Map<String, Object> body : List.<Map<String, Object>>of(Map.of("priceLevel", 5),
				Map.of("timeZone", "Asia/Nowhere"), Map.of("address", Map.of("line", "1 Road", "province", "KH-26")),
				Map.of("name", "n".repeat(121)), Map.of("phone", "12ab"), Map.of("slug", "a b"))) {
			fx.patch(owner, path, body).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
					.isEqualTo("VALIDATION_FAILED");
		}

		// Slug owned by another restaurant, given in different case.
		fx.patch(owner, path, Map.of("slug", fx.slug(other).toUpperCase())).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("SLUG_TAKEN");

		// Mass assignment: status, owner and id are not part of the request shape.
		for (Map<String, Object> body : List.<Map<String, Object>>of(Map.of("status", "APPROVED"),
				Map.of("ownerId", UUID.randomUUID().toString()), Map.of("id", other.toString()),
				Map.of("version", 7))) {
			fx.patch(owner, path, body).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
					.isEqualTo("MALFORMED_REQUEST");
		}

		Map<String, Object> row = jdbc.queryForMap("SELECT name, status, time_zone, price_level FROM restaurants WHERE id = ?", id);
		assertThat(row).containsEntry("name", "Valid " + token).containsEntry("status", "DRAFT")
				.containsEntry("time_zone", "Asia/Phnom_Penh");
		assertThat(row.get("price_level")).isNull();
	}

	@SuppressWarnings("unchecked")
	static List<Object> fields(Map<?, ?> problem) {
		return ((List<Map<String, Object>>) problem.get("errors")).stream().map(e -> e.get("field")).toList();
	}
}
