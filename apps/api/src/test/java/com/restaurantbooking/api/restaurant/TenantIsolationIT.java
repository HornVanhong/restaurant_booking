package com.restaurantbooking.api.restaurant;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.ZoneId;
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
class TenantIsolationIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Restaurants fx;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
	}

	private record Owned(UUID restaurant, UUID section, UUID item, UUID image) {
	}

	private Owned populated(TestApi.Session owner, String name) {
		UUID id = fx.create(owner, Map.of("name", name));
		String base = "/api/v1/owner/restaurants/" + id;
		fx.put(owner, base + "/hours", Restaurants.weekly(2, "10:00", "20:00")).expectStatus().isOk();
		fx.put(owner, base + "/hours/exceptions/" + inTenDays(), Map.of("closed", true)).expectStatus().isOk();
		UUID section = id(fx.post(owner, base + "/menu/sections", Map.of("name", "Mains")).expectStatus().isCreated());
		UUID item = id(fx.post(owner, base + "/menu/sections/" + section + "/items",
				Map.of("name", "Lok lak", "price", Map.of("amount", "7.50", "currency", "USD"))).expectStatus().isCreated());
		UUID image = id(fx.upload(owner, id, Images.png(), "a.png", MediaType.IMAGE_PNG, "Front").expectStatus().isCreated());
		return new Owned(id, section, item, image);
	}

	@Test // TC-045
	void ownerCannotReadOrChangeAnotherOwnersRestaurant() {
		String token = Restaurants.token();
		TestApi.Session ownerA = fx.owner();
		TestApi.Session ownerB = fx.owner();
		Owned a = populated(ownerA, "Tenant A " + token);
		Owned b = populated(ownerB, "Tenant B " + token);
		long auditBefore = fx.auditCount(a.restaurant());
		String base = "/api/v1/owner/restaurants/" + a.restaurant();
		Map<String, Object> price = Map.of("amount", "1.00", "currency", "USD");

		List<RestTestClient.ResponseSpec> attempts = List.of(
				fx.get(ownerB, base),
				fx.patch(ownerB, base, Map.of("name", "Hijacked")),
				fx.post(ownerB, base + "/submit", null),
				fx.get(ownerB, base + "/hours"),
				fx.put(ownerB, base + "/hours", Restaurants.weekly(1, "09:00", "10:00")),
				fx.get(ownerB, base + "/hours/exceptions"),
				fx.put(ownerB, base + "/hours/exceptions/" + inTenDays(), Map.of("closed", true)),
				fx.delete(ownerB, base + "/hours/exceptions/" + inTenDays()),
				fx.get(ownerB, base + "/images"),
				fx.upload(ownerB, a.restaurant(), Images.jpeg(), "x.jpg", MediaType.IMAGE_JPEG, "Mine"),
				fx.patch(ownerB, base + "/images/" + a.image(), Map.of("altText", "Mine")),
				fx.put(ownerB, base + "/images/order", Map.of("ids", List.of(a.image()))),
				fx.post(ownerB, base + "/images/" + a.image() + "/cover", null),
				fx.delete(ownerB, base + "/images/" + a.image()),
				fx.get(ownerB, base + "/menu"),
				fx.post(ownerB, base + "/menu/sections", Map.of("name", "Injected")),
				fx.patch(ownerB, base + "/menu/sections/" + a.section(), Map.of("name", "Renamed")),
				fx.put(ownerB, base + "/menu/sections/order", Map.of("ids", List.of(a.section()))),
				fx.delete(ownerB, base + "/menu/sections/" + a.section()),
				fx.post(ownerB, base + "/menu/sections/" + a.section() + "/items", Map.of("name", "X", "price", price)),
				fx.put(ownerB, base + "/menu/sections/" + a.section() + "/items/order", Map.of("ids", List.of(a.item()))),
				fx.patch(ownerB, base + "/menu/items/" + a.item(), Map.of("name", "Renamed")),
				fx.delete(ownerB, base + "/menu/items/" + a.item()),
				// Owner A uses owner B's child ids under A's own restaurant path.
				fx.patch(ownerA, base + "/menu/items/" + b.item(), Map.of("name", "Cross")),
				fx.delete(ownerA, base + "/menu/items/" + b.item()),
				fx.patch(ownerA, base + "/menu/sections/" + b.section(), Map.of("name", "Cross")),
				fx.post(ownerA, base + "/menu/sections/" + b.section() + "/items", Map.of("name", "X", "price", price)),
				fx.delete(ownerA, base + "/images/" + b.image()),
				fx.post(ownerA, base + "/images/" + b.image() + "/cover", null));
		for (RestTestClient.ResponseSpec attempt : attempts) {
			attempt.expectStatus().isNotFound().expectBody().jsonPath("$.code").isEqualTo("NOT_FOUND");
		}

		assertThat(jdbc.queryForObject("SELECT name FROM restaurants WHERE id = ?", String.class, a.restaurant()))
				.isEqualTo("Tenant A " + token);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM restaurant_images WHERE restaurant_id = ?", Integer.class,
				a.restaurant())).isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM menu_items WHERE id IN (?, ?)", Integer.class, a.item(),
				b.item())).isEqualTo(2);
		assertThat(jdbc.queryForObject("SELECT name FROM menu_sections WHERE id = ?", String.class, b.section()))
				.isEqualTo("Mains");
		assertThat(jdbc.queryForObject("SELECT count(*) FROM opening_hours WHERE restaurant_id = ?", Integer.class,
				a.restaurant())).isEqualTo(1);
		assertThat(fx.auditCount(a.restaurant())).isEqualTo(auditBefore);
	}

	@Test // TC-046
	void ownersListOnlyTheirOwnRestaurants() {
		String token = Restaurants.token();
		TestApi.Session ownerA = fx.owner();
		TestApi.Session ownerB = fx.owner();
		UUID a1 = fx.create(ownerA, Map.of("name", "List A1 " + token));
		UUID a2 = fx.create(ownerA, Map.of("name", "List A2 " + token));
		UUID b1 = fx.create(ownerB, Map.of("name", "List B1 " + token));

		assertThat(ids(ownerA)).containsExactlyInAnyOrder(a1.toString(), a2.toString());
		assertThat(ids(ownerB)).containsExactly(b1.toString());
	}

	@SuppressWarnings("unchecked")
	private List<Object> ids(TestApi.Session owner) {
		List<Map<String, Object>> list = fx.get(owner, "/api/v1/owner/restaurants").expectStatus().isOk()
				.returnResult(List.class).getResponseBody();
		return list.stream().map(r -> r.get("id")).toList();
	}

	static UUID id(RestTestClient.ResponseSpec spec) {
		return UUID.fromString((String) spec.returnResult(Map.class).getResponseBody().get("id"));
	}

	static LocalDate inTenDays() {
		return LocalDate.now(ZoneId.of("Asia/Phnom_Penh")).plusDays(10);
	}
}
