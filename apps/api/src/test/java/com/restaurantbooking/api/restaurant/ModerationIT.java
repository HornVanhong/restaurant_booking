package com.restaurantbooking.api.restaurant;

import static org.assertj.core.api.Assertions.assertThat;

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
class ModerationIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Restaurants fx;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
	}

	@Test // TC-038
	void incompleteRestaurantCannotBeSubmitted() {
		TestApi.Session owner = fx.owner();
		UUID id = fx.create(owner, Map.of("name", "Incomplete " + Restaurants.token(), "phone", "+85512345678",
				"address", Map.of("line", "1 Road", "province", "KH-12")));

		Map<?, ?> problem = fx.post(owner, "/api/v1/owner/restaurants/" + id + "/submit", null)
				.expectStatus().isEqualTo(422).returnResult(Map.class).getResponseBody();

		assertThat(problem.get("code")).isEqualTo("PROFILE_INCOMPLETE");
		assertThat(OwnerRestaurantIT.fields(problem)).containsExactlyInAnyOrder("cuisineIds", "hours");
		assertThat(fx.status(id)).isEqualTo("DRAFT");
	}

	@Test // TC-039
	void onlyApprovedRestaurantsArePublicThroughTheLifecycle() {
		TestApi.Session owner = fx.owner();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID id = fx.completeDraft(owner, "Lifecycle " + token, fx.cuisine(admin, "Life " + token));
		String base = "/api/v1/admin/restaurants/" + id;

		assertThat(publicIds(token)).isEmpty();
		fx.post(owner, "/api/v1/owner/restaurants/" + id + "/submit", null).expectStatus().isOk()
				.expectBody().jsonPath("$.status").isEqualTo("PENDING_REVIEW");
		assertThat(publicIds(token)).isEmpty();

		fx.post(admin, base + "/approve", null).expectStatus().isOk()
				.expectBody().jsonPath("$.restaurant.status").isEqualTo("APPROVED");
		assertThat(publicIds(token)).containsExactly(id.toString());

		fx.post(admin, base + "/suspend", Map.of("reason", "Health inspection pending")).expectStatus().isOk();
		assertThat(publicIds(token)).isEmpty();
		fx.get(null, "/api/v1/restaurants/" + fx.slug(id)).expectStatus().isNotFound();

		fx.post(admin, base + "/reinstate", null).expectStatus().isOk();
		assertThat(publicIds(token)).containsExactly(id.toString());

		assertThat(jdbc.queryForList("SELECT action FROM audit_events WHERE restaurant_id = ? ORDER BY occurred_at, action",
				String.class, id)).containsSubsequence("RESTAURANT_SUBMITTED", "RESTAURANT_APPROVED",
						"RESTAURANT_SUSPENDED", "RESTAURANT_REINSTATED");
	}

	@Test // TC-040
	void invalidTransitionsAreRefusedAndRejectedRestaurantsCanBeResubmitted() {
		TestApi.Session owner = fx.owner();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID cuisine = fx.cuisine(admin, "Trans " + token);
		UUID draft = fx.completeDraft(owner, "Draft " + token, cuisine);
		String admins = "/api/v1/admin/restaurants/";

		fx.post(admin, admins + draft + "/approve", null).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("INVALID_STATUS_TRANSITION");

		fx.post(owner, "/api/v1/owner/restaurants/" + draft + "/submit", null).expectStatus().isOk();
		fx.post(admin, admins + draft + "/suspend", Map.of("reason", "x")).expectStatus().isEqualTo(409);
		fx.post(admin, admins + draft + "/reject", Map.of("reason", "  ")).expectStatus().isBadRequest()
				.expectBody().jsonPath("$.errors[0].field").isEqualTo("reason");
		fx.post(admin, admins + draft + "/reject", Map.of()).expectStatus().isBadRequest();

		fx.post(admin, admins + draft + "/reject", Map.of("reason", "Add photos of the dining room")).expectStatus().isOk();
		fx.get(owner, "/api/v1/owner/restaurants/" + draft).expectStatus().isOk().expectBody()
				.jsonPath("$.status").isEqualTo("REJECTED")
				.jsonPath("$.statusReason").isEqualTo("Add photos of the dining room");
		fx.post(owner, "/api/v1/owner/restaurants/" + draft + "/submit", null).expectStatus().isOk().expectBody()
				.jsonPath("$.status").isEqualTo("PENDING_REVIEW")
				.jsonPath("$.statusReason").doesNotExist();

		UUID approved = fx.approved(owner, admin, "Approved " + token, cuisine);
		fx.post(owner, "/api/v1/owner/restaurants/" + approved + "/submit", null).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("INVALID_STATUS_TRANSITION");
		fx.post(admin, admins + approved + "/reinstate", null).expectStatus().isEqualTo(409);
		assertThat(fx.status(approved)).isEqualTo("APPROVED");

		fx.post(admin, admins + UUID.randomUUID() + "/approve", null).expectStatus().isNotFound();
	}

	@Test // TC-041
	void onlyAdministratorsModerateAndAdministratorsHaveNoOwnerAccess() {
		TestApi.Session owner = fx.owner();
		TestApi.Session customer = fx.customer();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID id = fx.completeDraft(owner, "Roles " + token, fx.cuisine(admin, "Roles " + token));
		fx.post(owner, "/api/v1/owner/restaurants/" + id + "/submit", null).expectStatus().isOk();

		for (TestApi.Session caller : List.of(owner, customer)) {
			fx.post(caller, "/api/v1/admin/restaurants/" + id + "/approve", null).expectStatus().isForbidden()
					.expectBody().jsonPath("$.code").isEqualTo("FORBIDDEN");
			fx.get(caller, "/api/v1/admin/restaurants").expectStatus().isForbidden();
		}
		fx.get(admin, "/api/v1/owner/restaurants/" + id).expectStatus().isForbidden();
		fx.patch(admin, "/api/v1/owner/restaurants/" + id, Map.of("name", "Admin edit")).expectStatus().isForbidden();
		fx.post(null, "/api/v1/admin/restaurants/" + id + "/approve", null).expectStatus().isUnauthorized();

		assertThat(fx.status(id)).isEqualTo("PENDING_REVIEW");
		fx.get(admin, "/api/v1/admin/restaurants?status=PENDING_REVIEW&q=" + token).expectStatus().isOk().expectBody()
				.jsonPath("$.totalElements").isEqualTo(1)
				.jsonPath("$.items[0].owners[0].email").isEqualTo(owner.email());
	}

	@SuppressWarnings("unchecked")
	private List<Object> publicIds(String token) {
		Map<?, ?> page = fx.get(null, "/api/v1/restaurants?q=" + token).expectStatus().isOk().returnResult(Map.class)
				.getResponseBody();
		return ((List<Map<String, Object>>) page.get("items")).stream().map(i -> i.get("id")).toList();
	}
}
