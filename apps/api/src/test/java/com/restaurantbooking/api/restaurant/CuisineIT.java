package com.restaurantbooking.api.restaurant;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class CuisineIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Restaurants fx;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
	}

	@Test // TC-047
	void administratorsManageCuisines() {
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();

		Map<?, ?> created = fx.post(admin, "/api/v1/admin/cuisines", Map.of("nameEn", "Khmer " + token, "nameKm", "ខ្មែរ " + token))
				.expectStatus().isCreated().returnResult(Map.class).getResponseBody();
		UUID id = UUID.fromString((String) created.get("id"));
		assertThat(created.get("slug")).isEqualTo("khmer-" + token);

		fx.post(admin, "/api/v1/admin/cuisines", Map.of("nameEn", "KHMER " + token.toUpperCase(), "nameKm", "other " + token))
				.expectStatus().isEqualTo(409).expectBody().jsonPath("$.code").isEqualTo("CUISINE_NAME_TAKEN");
		fx.post(admin, "/api/v1/admin/cuisines", Map.of("nameEn", "Other " + token, "nameKm", "ខ្មែរ " + token))
				.expectStatus().isEqualTo(409);
		fx.post(admin, "/api/v1/admin/cuisines", Map.of("nameEn", " ", "nameKm", "x")).expectStatus().isBadRequest();

		fx.patch(admin, "/api/v1/admin/cuisines/" + id, Map.of("nameEn", "Cambodian " + token)).expectStatus().isOk()
				.expectBody().jsonPath("$.nameEn").isEqualTo("Cambodian " + token)
				.jsonPath("$.slug").isEqualTo("khmer-" + token);

		// In use by a draft restaurant: cannot be deleted.
		fx.create(fx.owner(), Map.of("name", "Uses " + token, "cuisineIds", List.of(id)));
		fx.delete(admin, "/api/v1/admin/cuisines/" + id).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("CUISINE_IN_USE");

		UUID unused = fx.cuisine(admin, "Unused " + token);
		fx.delete(admin, "/api/v1/admin/cuisines/" + unused).expectStatus().isNoContent();
		fx.delete(admin, "/api/v1/admin/cuisines/" + unused).expectStatus().isNotFound();

		for (TestApi.Session caller : List.of(fx.owner(), fx.customer())) {
			fx.post(caller, "/api/v1/admin/cuisines", Map.of("nameEn", "X " + token, "nameKm", "Y " + token))
					.expectStatus().isForbidden();
			fx.delete(caller, "/api/v1/admin/cuisines/" + id).expectStatus().isForbidden();
		}

		List<Map<String, Object>> all = fx.get(null, "/api/v1/cuisines").expectStatus().isOk()
				.returnResult(List.class).getResponseBody();
		List<String> names = all.stream().map(c -> (String) c.get("nameEn")).toList();
		assertThat(names).contains("Cambodian " + token).doesNotContain("Unused " + token);
		List<String> sorted = new ArrayList<>(names);
		sorted.sort(String.CASE_INSENSITIVE_ORDER);
		assertThat(names).isEqualTo(sorted);
		Restaurants.assertKeys(all.get(0), "id", "slug", "nameEn", "nameKm");
	}

	@Test // TC-048
	void ownersAssignOnlyExistingCuisinesAndAtMostFive() {
		TestApi.Session admin = fx.admin();
		TestApi.Session owner = fx.owner();
		String token = Restaurants.token();
		List<UUID> six = new ArrayList<>();
		for (int i = 0; i < 6; i++) {
			six.add(fx.cuisine(admin, "Six " + i + " " + token));
		}
		UUID id = fx.create(owner, Map.of("name", "Assign " + token, "cuisineIds", six.subList(0, 2)));
		String path = "/api/v1/owner/restaurants/" + id;

		for (Object ids : List.of(List.of(UUID.randomUUID()), six, List.of(six.get(0), six.get(0)))) {
			fx.patch(owner, path, Map.of("cuisineIds", ids)).expectStatus().isBadRequest()
					.expectBody().jsonPath("$.errors[0].field").isEqualTo("cuisineIds");
		}
		assertThat(jdbc.queryForList("SELECT cuisine_id FROM restaurant_cuisines WHERE restaurant_id = ?", UUID.class, id))
				.containsExactlyInAnyOrderElementsOf(six.subList(0, 2));

		fx.patch(owner, path, Map.of("cuisineIds", six.subList(1, 6))).expectStatus().isOk()
				.expectBody().jsonPath("$.cuisines.length()").isEqualTo(5);
	}
}
