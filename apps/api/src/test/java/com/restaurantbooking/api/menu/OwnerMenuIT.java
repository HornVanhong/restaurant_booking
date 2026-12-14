package com.restaurantbooking.api.menu;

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
class OwnerMenuIT {

	private static final Map<String, Object> PRICE = Map.of("amount", "5.00", "currency", "USD");

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Restaurants fx;
	private TestApi.Session owner;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
		owner = fx.owner();
	}

	@Test // TC-059
	@SuppressWarnings("unchecked")
	void sectionsAndItemsAreCreatedUpdatedReorderedMovedAndDeleted() {
		UUID id = fx.create(owner, Map.of("name", "Menu " + Restaurants.token()));
		String base = "/api/v1/owner/restaurants/" + id + "/menu";
		UUID starters = section(base, "Starters");
		UUID mains = section(base, "Mains");
		UUID drinks = section(base, "Drinks");
		UUID springRolls = item(base, starters, "Spring rolls");
		UUID salad = item(base, starters, "Mango salad");
		UUID amok = item(base, mains, "Fish amok");

		fx.patch(owner, base + "/sections/" + starters, Map.of("name", "Small plates", "description", "To share"))
				.expectStatus().isOk().expectBody().jsonPath("$.name").isEqualTo("Small plates")
				.jsonPath("$.items.length()").isEqualTo(2);
		Map<String, Object> clear = new HashMap<>();
		clear.put("description", null);
		fx.patch(owner, base + "/sections/" + starters, clear).expectStatus().isOk()
				.expectBody().jsonPath("$.description").doesNotExist();
		fx.patch(owner, base + "/items/" + amok, Map.of("name", "Fish amok (steamed)", "price",
				Map.of("amount", "9.25", "currency", "USD"))).expectStatus().isOk()
				.expectBody().jsonPath("$.price.amount").isEqualTo("9.25");

		fx.put(owner, base + "/sections/order", Map.of("ids", List.of(drinks, starters, mains))).expectStatus().isOk();
		for (Object ids : List.of(List.of(drinks, starters), List.of(drinks, starters, mains, mains),
				List.of(drinks, starters, UUID.randomUUID()))) {
			fx.put(owner, base + "/sections/order", Map.of("ids", ids)).expectStatus().isBadRequest();
		}
		fx.put(owner, base + "/sections/" + starters + "/items/order", Map.of("ids", List.of(salad, springRolls)))
				.expectStatus().isOk().expectBody().jsonPath("$.items[0].id").isEqualTo(salad.toString());

		// Move an item to another section: it goes to the end of that section.
		fx.patch(owner, base + "/items/" + salad, Map.of("sectionId", mains)).expectStatus().isOk()
				.expectBody().jsonPath("$.sectionId").isEqualTo(mains.toString());
		fx.patch(owner, base + "/items/" + salad, Map.of("sectionId", UUID.randomUUID())).expectStatus().isBadRequest();

		Map<?, ?> menu = fx.get(owner, base).expectStatus().isOk().returnResult(Map.class).getResponseBody();
		List<Map<String, Object>> sections = (List<Map<String, Object>>) menu.get("sections");
		assertThat(sections).extracting(s -> s.get("id")).containsExactly(drinks.toString(), starters.toString(),
				mains.toString());
		assertThat((List<Map<String, Object>>) sections.get(2).get("items")).extracting(i -> i.get("id"))
				.containsExactly(amok.toString(), salad.toString());

		fx.delete(owner, base + "/sections/" + mains).expectStatus().isNoContent();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM menu_items WHERE id IN (?, ?)", Integer.class, amok, salad))
				.isZero();
		fx.delete(owner, base + "/items/" + springRolls).expectStatus().isNoContent();
		fx.delete(owner, base + "/items/" + springRolls).expectStatus().isNotFound();
		fx.post(owner, base + "/sections", Map.of("description", "no name")).expectStatus().isBadRequest();

		assertThat(jdbc.queryForList("SELECT DISTINCT action FROM audit_events WHERE restaurant_id = ?", String.class, id))
				.contains("MENU_SECTION_CREATED", "MENU_SECTION_UPDATED", "MENU_SECTION_DELETED", "MENU_ITEM_CREATED",
						"MENU_ITEM_UPDATED", "MENU_ITEM_DELETED", "MENU_REORDERED");
	}

	@Test // TC-060
	@SuppressWarnings("unchecked")
	void hiddenItemsAndSectionsAreNotPublic() {
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID id = fx.approved(owner, admin, "Hidden menu " + token, fx.cuisine(admin, "Menu " + token));
		String base = "/api/v1/owner/restaurants/" + id + "/menu";
		UUID mains = section(base, "Mains");
		UUID secret = section(base, "Secret menu");
		UUID visible = item(base, mains, "Lok lak");
		UUID hidden = item(base, mains, "Seasonal crab");
		item(base, secret, "Chef special");
		fx.patch(owner, base + "/items/" + hidden, Map.of("visible", false)).expectStatus().isOk();
		fx.patch(owner, base + "/sections/" + secret, Map.of("visible", false)).expectStatus().isOk();

		Map<?, ?> publicMenu = fx.get(null, "/api/v1/restaurants/" + fx.slug(id) + "/menu").expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		List<Map<String, Object>> sections = (List<Map<String, Object>>) publicMenu.get("sections");
		assertThat(sections).singleElement().satisfies(s -> {
			Restaurants.assertKeys(s, "id", "name", "description", "items");
			List<Map<String, Object>> items = (List<Map<String, Object>>) s.get("items");
			assertThat(items).extracting(i -> i.get("id")).containsExactly(visible.toString());
			Restaurants.assertKeys(items.get(0), "id", "name", "description", "price");
		});

		fx.get(owner, base).expectStatus().isOk().expectBody().jsonPath("$.sections.length()").isEqualTo(2)
				.jsonPath("$.sections[0].items.length()").isEqualTo(2);
	}

	private UUID section(String base, String name) {
		return id(fx.post(owner, base + "/sections", Map.of("name", name)).expectStatus().isCreated());
	}

	private UUID item(String base, UUID section, String name) {
		return id(fx.post(owner, base + "/sections/" + section + "/items", Map.of("name", name, "price", PRICE))
				.expectStatus().isCreated());
	}

	private static UUID id(RestTestClient.ResponseSpec spec) {
		return UUID.fromString((String) spec.returnResult(Map.class).getResponseBody().get("id"));
	}
}
