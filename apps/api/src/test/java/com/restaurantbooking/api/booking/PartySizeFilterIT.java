package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;

@IntegrationTest
@SuppressWarnings("unchecked")
class PartySizeFilterIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@SuppressWarnings("unchecked")
	private List<Object> names(Restaurants fx, String query) {
		Map<String, Object> page = fx.get(null, "/api/v1/restaurants?" + query).expectStatus().isOk().returnResult(Map.class)
				.getResponseBody();
		return ((List<Map<String, Object>>) page.get("items")).stream().map(i -> i.get("name")).toList();
	}

	@Test // TC-096, TC-097
	void partySizeFilterAndPublicBookingInfo() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		String tok = Restaurants.token();
		Venue small = bk.venueNamed("Small " + tok, Bookings.PHNOM_PENH, "10:00", "22:00");
		bk.table(small, "T", 1, 4);
		Venue large = bk.venueNamed("Large " + tok, Bookings.PHNOM_PENH, "10:00", "22:00");
		bk.table(large, "T8", 1, 8);
		UUID ten = bk.table(large, "T10", 1, 10);
		fx.patch(large.owner(), large.ownerBase() + "/tables/" + ten, Map.of("active", false)).expectStatus().isOk();
		Venue limited = bk.venueNamed("Limited " + tok, Bookings.PHNOM_PENH, "10:00", "22:00");
		bk.table(limited, "T", 1, 8);
		bk.settings(limited, Map.of("partySizeMax", 6));
		Venue empty = bk.venueNamed("Empty " + tok, Bookings.PHNOM_PENH, "10:00", "22:00");
		Venue min = bk.venueNamed("Minimum " + tok, Bookings.PHNOM_PENH, "10:00", "22:00");
		bk.table(min, "T", 6, 8);

		// TC-096
		assertThat(names(fx, "q=" + tok)).hasSize(5);
		assertThat(names(fx, "q=" + tok + "&partySize=2")).containsExactly("Large " + tok, "Limited " + tok,
				"Small " + tok);
		assertThat(names(fx, "q=" + tok + "&partySize=6")).containsExactly("Large " + tok, "Limited " + tok,
				"Minimum " + tok);
		assertThat(names(fx, "q=" + tok + "&partySize=8")).containsExactly("Large " + tok, "Minimum " + tok);
		assertThat(names(fx, "q=" + tok + "&partySize=10")).isEmpty();
		for (String bad : List.of("0", "abc", "51", "2.5")) {
			fx.get(null, "/api/v1/restaurants?partySize=" + bad).expectStatus().isBadRequest().expectBody()
					.jsonPath("$.errors[0].field").isEqualTo("partySize");
		}

		// TC-097
		Map<String, Object> detail = fx.get(null, "/api/v1/restaurants/" + small.slug()).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		Map<?, ?> booking = (Map<?, ?>) detail.get("booking");
		Restaurants.assertKeys(booking, "partySizeMin", "partySizeMax", "horizonDays", "slotIntervalMinutes",
				"durationMinutes", "customerCancelCutoffMinutes", "bookable");
		assertThat(booking).isEqualTo(Map.of("partySizeMin", 1, "partySizeMax", 20, "horizonDays", 60,
				"slotIntervalMinutes", 15, "durationMinutes", 90, "customerCancelCutoffMinutes", 120, "bookable", true));
		fx.get(null, "/api/v1/restaurants/" + empty.slug()).expectStatus().isOk().expectBody()
				.jsonPath("$.booking.bookable").isEqualTo(false);
		fx.get(null, "/api/v1/restaurants/" + limited.slug()).expectStatus().isOk().expectBody()
				.jsonPath("$.booking.partySizeMax").isEqualTo(6);
		String raw = fx.get(null, "/api/v1/restaurants/" + small.slug()).returnResult(String.class).getResponseBody();
		assertThat(raw).doesNotContain("bufferMinutes", "minLeadMinutes", "\"T\"");
	}
}
