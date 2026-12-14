package com.restaurantbooking.api.menu;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class MenuPriceIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-061
	void pricesAreExactDecimalsInUsdAndInvalidAmountsAreRejected() {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi.Session owner = fx.owner();
		UUID id = fx.create(owner, Map.of("name", "Prices " + Restaurants.token()));
		String base = "/api/v1/owner/restaurants/" + id + "/menu";
		UUID section = UUID.fromString((String) fx.post(owner, base + "/sections", Map.of("name", "All"))
				.expectStatus().isCreated().returnResult(Map.class).getResponseBody().get("id"));
		String items = base + "/sections/" + section + "/items";

		for (String[] c : new String[][] { { "12.5", "12.50" }, { "0", "0.00" }, { "99999999.99", "99999999.99" },
				{ "0.10", "0.10" } }) {
			Map<?, ?> item = fx.post(owner, items, Map.of("name", "Item " + c[0], "price", Map.of("amount", c[0], "currency", "USD")))
					.expectStatus().isCreated().returnResult(Map.class).getResponseBody();
			assertThat(item.get("price")).isEqualTo(Map.of("amount", c[1], "currency", "USD"));
			BigDecimal stored = jdbc.queryForObject("SELECT price_amount FROM menu_items WHERE id = ?", BigDecimal.class,
					UUID.fromString((String) item.get("id")));
			assertThat(stored).isEqualByComparingTo(c[1]).hasScaleOf(2);
		}

		List<Map<String, Object>> invalid = List.of(Map.of("amount", 12.5, "currency", "USD"),
				Map.of("amount", "-1", "currency", "USD"), Map.of("amount", "1.005", "currency", "USD"),
				Map.of("amount", "1e3", "currency", "USD"), Map.of("amount", "100000000", "currency", "USD"),
				Map.of("amount", "5.00", "currency", "usd"), Map.of("amount", "5.00", "currency", "KHR"),
				Map.of("amount", "5.00"));
		for (Map<String, Object> price : invalid) {
			fx.post(owner, items, Map.of("name", "Bad", "price", price)).expectStatus().isBadRequest()
					.expectBody().jsonPath("$.errors[0].field").value(f -> assertThat((String) f).startsWith("price."));
		}
		fx.post(owner, items, Map.of("name", "No price")).expectStatus().isBadRequest();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM menu_items WHERE section_id = ?", Integer.class, section))
				.isEqualTo(4);
		assertThat(jdbc.queryForObject("SELECT data_type FROM information_schema.columns WHERE table_name = 'menu_items' "
				+ "AND column_name = 'price_amount'", String.class)).isEqualTo("numeric");
	}
}
