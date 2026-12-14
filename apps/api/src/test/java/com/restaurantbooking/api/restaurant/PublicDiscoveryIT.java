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
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class PublicDiscoveryIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Restaurants fx;
	private TestApi.Session owner;
	private TestApi.Session admin;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
		owner = fx.owner();
		admin = fx.admin();
	}

	@Test // TC-049
	void cuisineFilterReturnsOnlyPublicRestaurantsWithThatCuisine() {
		String token = Restaurants.token();
		UUID khmer = fx.cuisine(admin, "Khmer " + token);
		UUID italian = fx.cuisine(admin, "Italian " + token);
		UUID publicKhmer = fx.approved(owner, admin, "Angkor " + token, khmer);
		fx.approved(owner, admin, "Roma " + token, italian);
		fx.completeDraft(owner, "Draft Khmer " + token, khmer);

		assertThat(ids(page("/api/v1/restaurants?cuisine={c}", fx.cuisineSlug(khmer))))
				.containsExactly(publicKhmer.toString());
		assertThat(page("/api/v1/restaurants?cuisine={c}", "no-such-cuisine-" + token).get("totalElements")).isEqualTo(0);
	}

	@Test // TC-050
	@SuppressWarnings("unchecked")
	void onlyApprovedRestaurantsAreListedWithPaginationAndSorting() {
		String token = Restaurants.token();
		UUID cuisine = fx.cuisine(admin, "List " + token);
		UUID charlie = fx.approved(owner, admin, "Charlie " + token, cuisine);
		UUID alpha = fx.approved(owner, admin, "alpha " + token, cuisine);
		UUID bravo = fx.approved(owner, admin, "Bravo " + token, cuisine);
		fx.create(owner, Map.of("name", "Draft " + token));
		UUID pending = fx.completeDraft(owner, "Pending " + token, cuisine);
		fx.post(owner, "/api/v1/owner/restaurants/" + pending + "/submit", null).expectStatus().isOk();
		UUID rejected = fx.completeDraft(owner, "Rejected " + token, cuisine);
		fx.post(owner, "/api/v1/owner/restaurants/" + rejected + "/submit", null).expectStatus().isOk();
		fx.post(admin, "/api/v1/admin/restaurants/" + rejected + "/reject", Map.of("reason", "No")).expectStatus().isOk();
		UUID suspended = fx.approved(owner, admin, "Suspended " + token, cuisine);
		fx.post(admin, "/api/v1/admin/restaurants/" + suspended + "/suspend", Map.of("reason", "No")).expectStatus().isOk();

		Map<?, ?> byName = page("/api/v1/restaurants?q={q}&sort=name", token);
		assertThat(ids(byName)).containsExactly(alpha.toString(), bravo.toString(), charlie.toString());
		assertThat(byName.get("totalElements")).isEqualTo(3);
		Restaurants.assertKeys(byName, "items", "page", "size", "totalElements", "totalPages");
		Map<?, ?> first = items(byName).get(0);
		Restaurants.assertKeys(first, "id", "slug", "name", "priceLevel", "province", "locality", "cuisines", "coverImage");
		assertThat(first.get("province")).isEqualTo(Map.of("code", "KH-12", "name", "Phnom Penh"));

		assertThat(ids(page("/api/v1/restaurants?q={q}&sort=newest", token)))
				.containsExactly(bravo.toString(), alpha.toString(), charlie.toString());

		Map<?, ?> page0 = page("/api/v1/restaurants?q={q}&size=2&page=0", token);
		Map<?, ?> page1 = page("/api/v1/restaurants?q={q}&size=2&page=1", token);
		assertThat(ids(page0)).containsExactly(alpha.toString(), bravo.toString());
		assertThat(ids(page1)).containsExactly(charlie.toString());
		assertThat((Map<String, Object>) page0).containsEntry("page", 0).containsEntry("size", 2).containsEntry("totalElements", 3)
				.containsEntry("totalPages", 2);
	}

	@Test // TC-051
	void invalidPaginationSortFilterOrUnknownParametersAreRejected() {
		for (String query : List.of("size=0", "size=101", "page=-1", "page=abc", "sort=rating", "priceLevel=5",
				"priceLevel=1,,2", "province=KH-26", "province=kh-12", "foo=1", "cuisine=Not%20A%20Slug",
				"page=1&page=2", "q=" + "a".repeat(101))) {
			client.get().uri("/api/v1/restaurants?" + query).exchange().expectStatus().isBadRequest()
					.expectHeader().contentType("application/problem+json")
					.expectBody().jsonPath("$.code").isEqualTo("VALIDATION_FAILED")
					.jsonPath("$.errors[0].field").exists();
		}
	}

	@Test // TC-052
	void searchAndFiltersReturnOnlyMatchingPublicRestaurants() {
		String token = Restaurants.token();
		UUID cuisine = fx.cuisine(admin, "Search " + token);
		UUID byName = fx.approved(owner, admin, "Riverside " + token, cuisine);
		UUID byDescription = approvedWith(Map.of("name", "Plain place", "description", "Famous for " + token + " dessert"),
				cuisine);
		UUID khmerName = fx.approved(owner, admin, "ផ្ទះបាយ " + token, cuisine);
		UUID percent = fx.approved(owner, admin, "Deal 50% " + token, cuisine);
		UUID fiveHundred = fx.approved(owner, admin, "Deal 500 " + token, cuisine);

		assertThat(ids(page("/api/v1/restaurants?q={q}", token.toUpperCase()))).containsExactlyInAnyOrder(
				byName.toString(), byDescription.toString(), khmerName.toString(), percent.toString(), fiveHundred.toString());
		assertThat(ids(page("/api/v1/restaurants?q={q}", "ផ្ទះបាយ " + token))).containsExactly(khmerName.toString());
		assertThat(ids(page("/api/v1/restaurants?q={q}", "50% " + token))).containsExactly(percent.toString());

		String filterToken = Restaurants.token();
		UUID p1 = approvedWith(profile("Filter one " + filterToken, "KH-12", 1), cuisine);
		UUID p2 = approvedWith(profile("Filter two " + filterToken, "KH-12", 3), cuisine);
		UUID p3 = approvedWith(profile("Filter three " + filterToken, "KH-17", 3), cuisine);

		assertThat(ids(page("/api/v1/restaurants?q={q}&province=KH-12", filterToken)))
				.containsExactlyInAnyOrder(p1.toString(), p2.toString());
		assertThat(ids(page("/api/v1/restaurants?q={q}&priceLevel=3", filterToken)))
				.containsExactlyInAnyOrder(p2.toString(), p3.toString());
		assertThat(ids(page("/api/v1/restaurants?q={q}&province=KH-12&priceLevel=2,3", filterToken)))
				.containsExactly(p2.toString());
		assertThat(ids(page("/api/v1/restaurants?q={q}&priceLevel=1,3", filterToken)))
				.containsExactlyInAnyOrder(p1.toString(), p2.toString(), p3.toString());
	}

	private Map<String, Object> profile(String name, String province, int priceLevel) {
		Map<String, Object> body = new HashMap<>();
		body.put("name", name);
		body.put("phone", "+85512345678");
		body.put("priceLevel", priceLevel);
		body.put("address", Map.of("line", "1 Road", "province", province));
		return body;
	}

	private UUID approvedWith(Map<String, Object> body, UUID cuisine) {
		Map<String, Object> complete = new HashMap<>(Restaurants.completeProfile((String) body.get("name"), cuisine));
		complete.putAll(body);
		UUID id = fx.create(owner, complete);
		fx.publish(owner, admin, id);
		return id;
	}

	private Map<?, ?> page(String template, Object... vars) {
		return fx.getWith(null, template, vars).expectStatus().isOk().returnResult(Map.class).getResponseBody();
	}

	@SuppressWarnings("unchecked")
	private static List<Map<String, Object>> items(Map<?, ?> page) {
		return (List<Map<String, Object>>) page.get("items");
	}

	private static List<Object> ids(Map<?, ?> page) {
		return items(page).stream().map(i -> i.get("id")).toList();
	}
}
