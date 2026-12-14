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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class OpeningHoursIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private Restaurants fx;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
	}

	@Test // TC-055
	@SuppressWarnings("unchecked")
	void weeklyHoursAreValidatedIncludingOvernightAndWeekWrap() {
		TestApi.Session owner = fx.owner();
		UUID id = fx.create(owner, Map.of("name", "Hours " + Restaurants.token()));
		String path = "/api/v1/owner/restaurants/" + id + "/hours";

		Map<String, Object> valid = Restaurants.weekly(6, "10:00", "14:00", 5, "22:00", "02:00", 1, "14:00", "17:00",
				1, "17:00", "22:00");
		Map<?, ?> saved = fx.put(owner, path, valid).expectStatus().isOk().returnResult(Map.class).getResponseBody();
		List<Map<String, Object>> expected = List.of(Map.of("day", 1, "opens", "14:00", "closes", "17:00"),
				Map.of("day", 1, "opens", "17:00", "closes", "22:00"), Map.of("day", 5, "opens", "22:00", "closes", "02:00"),
				Map.of("day", 6, "opens", "10:00", "closes", "14:00"));
		assertThat((List<Map<String, Object>>) saved.get("weekly")).isEqualTo(expected);

		List<Map<String, Object>> invalid = List.of(
				Restaurants.weekly(1, "10:00", "10:00"),
				Restaurants.weekly(1, "10:00", "14:00", 1, "13:00", "15:00"),
				Restaurants.weekly(6, "22:00", "02:00", 7, "01:00", "10:00"),
				Restaurants.weekly(7, "22:00", "02:00", 1, "01:00", "05:00"),
				Restaurants.weekly(1, "08:00", "09:00", 1, "10:00", "11:00", 1, "12:00", "13:00", 1, "14:00", "15:00"),
				Restaurants.weekly(8, "10:00", "11:00"),
				Restaurants.weekly(1, "25:00", "11:00"),
				Restaurants.weekly(1, "9:00", "11:00"),
				Map.of());
		for (Map<String, Object> body : invalid) {
			fx.put(owner, path, body).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
					.isEqualTo("VALIDATION_FAILED");
		}
		fx.get(owner, path).expectStatus().isOk().expectBody().jsonPath("$.weekly.length()").isEqualTo(4);

		fx.put(owner, path, Restaurants.weekly(6, "22:00", "02:00", 7, "01:00", "10:00")).expectStatus().isBadRequest()
				.expectBody().jsonPath("$.errors[0].message").isEqualTo("overlaps another interval");
	}

	@Test // TC-056
	@SuppressWarnings("unchecked")
	void dateExceptionsCloseOrOverrideHoursAndUpcomingOnesArePublic() {
		TestApi.Session owner = fx.owner();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID id = fx.approved(owner, admin, "Exceptions " + token, fx.cuisine(admin, "Exc " + token));
		String base = "/api/v1/owner/restaurants/" + id + "/hours/exceptions/";
		LocalDate today = LocalDate.now(ZoneId.of("Asia/Phnom_Penh"));

		fx.put(owner, base + today.plusDays(3), Map.of("closed", true, "note", "Khmer New Year")).expectStatus().isOk()
				.expectBody().jsonPath("$.closed").isEqualTo(true).jsonPath("$.note").isEqualTo("Khmer New Year");
		fx.put(owner, base + today.plusDays(4), Map.of("closed", false, "intervals",
				List.of(Map.of("opens", "11:00", "closes", "15:00"), Map.of("opens", "18:00", "closes", "01:00"))))
				.expectStatus().isOk().expectBody().jsonPath("$.intervals[1].closes").isEqualTo("01:00");
		fx.put(owner, base + today.plusDays(59), Map.of("closed", true)).expectStatus().isOk();
		fx.put(owner, base + today.plusDays(61), Map.of("closed", true)).expectStatus().isOk();

		for (Object[] bad : List.of(
				new Object[] { today.plusDays(5), Map.of("closed", true, "intervals", List.of(Map.of("opens", "11:00", "closes", "12:00"))) },
				new Object[] { today.plusDays(5), Map.of("closed", false) },
				new Object[] { today.plusDays(5), Map.of("intervals", List.of()) },
				new Object[] { today.plusDays(5), Map.of("closed", false, "intervals", List.of(
						Map.of("opens", "11:00", "closes", "15:00"), Map.of("opens", "14:00", "closes", "16:00"))) },
				new Object[] { today.minusDays(1), Map.of("closed", true) },
				new Object[] { today.plusDays(366), Map.of("closed", true) },
				new Object[] { "2026-02-30", Map.of("closed", true) })) {
			fx.put(owner, base + bad[0], bad[1]).expectStatus().isBadRequest();
		}

		List<Map<String, Object>> owned = fx.get(owner, "/api/v1/owner/restaurants/" + id + "/hours/exceptions")
				.expectStatus().isOk().returnResult(List.class).getResponseBody();
		assertThat(owned).extracting(e -> e.get("date")).containsExactly(today.plusDays(3).toString(),
				today.plusDays(4).toString(), today.plusDays(59).toString(), today.plusDays(61).toString());

		fx.delete(owner, base + today.plusDays(3)).expectStatus().isNoContent();
		fx.delete(owner, base + today.plusDays(3)).expectStatus().isNotFound();

		Map<?, ?> detail = fx.get(null, "/api/v1/restaurants/" + fx.slug(id)).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		List<Map<String, Object>> publicExceptions = (List<Map<String, Object>>) ((Map<?, ?>) detail.get("openingHours"))
				.get("exceptions");
		assertThat(publicExceptions).extracting(e -> e.get("date")).containsExactly(today.plusDays(4).toString(),
				today.plusDays(59).toString());
	}
}
