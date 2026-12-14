package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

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
class BookingSettingsIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-070
	void ownerReadsDefaultsAndReplacesSettingsWithValidation() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		String path = v.ownerBase() + "/booking-settings";

		Map<String, Object> defaults = fx.get(v.owner(), path).expectStatus().isOk().returnResult(Map.class).getResponseBody();
		assertThat(defaults).isEqualTo(Bookings.defaultSettings());

		Map<String, Object> next = Map.of("slotIntervalMinutes", 30, "durationMinutes", 120, "bufferMinutes", 10,
				"horizonDays", 30, "minLeadMinutes", 0, "partySizeMin", 2, "partySizeMax", 8,
				"customerCancelCutoffMinutes", 60);
		assertThat(fx.put(v.owner(), path, next).expectStatus().isOk().returnResult(Map.class).getResponseBody())
				.isEqualTo(next);
		assertThat(fx.get(v.owner(), path).expectStatus().isOk().returnResult(Map.class).getResponseBody())
				.isEqualTo(next);
		assertThat(jdbc.queryForObject("SELECT duration_minutes FROM restaurants WHERE id = ?", Integer.class, v.id()))
				.isEqualTo(120);

		List<Object[]> invalid = List.of(new Object[] { "slotIntervalMinutes", 20 },
				new Object[] { "slotIntervalMinutes", 45 }, new Object[] { "durationMinutes", 100 },
				new Object[] { "durationMinutes", 375 }, new Object[] { "bufferMinutes", 7 },
				new Object[] { "horizonDays", 0 }, new Object[] { "horizonDays", 366 },
				new Object[] { "minLeadMinutes", -1 }, new Object[] { "partySizeMax", 51 },
				new Object[] { "customerCancelCutoffMinutes", 10081 });
		for (Object[] c : invalid) {
			Map<String, Object> body = new HashMap<>(Bookings.defaultSettings());
			body.put((String) c[0], c[1]);
			fx.put(v.owner(), path, body).expectStatus().isBadRequest().expectBody()
					.jsonPath("$.code").isEqualTo("VALIDATION_FAILED").jsonPath("$.errors[0].field").isEqualTo(c[0]);
		}
		Map<String, Object> reversed = new HashMap<>(Bookings.defaultSettings());
		reversed.put("partySizeMin", 5);
		reversed.put("partySizeMax", 4);
		fx.put(v.owner(), path, reversed).expectStatus().isBadRequest().expectBody()
				.jsonPath("$.errors[0].field").isEqualTo("partySizeMax");
		Map<String, Object> missing = new HashMap<>(Bookings.defaultSettings());
		missing.remove("customerCancelCutoffMinutes");
		fx.put(v.owner(), path, missing).expectStatus().isBadRequest();
		Map<String, Object> unknown = new HashMap<>(Bookings.defaultSettings());
		unknown.put("depositAmount", "10.00");
		fx.put(v.owner(), path, unknown).expectStatus().isBadRequest().expectBody().jsonPath("$.code")
				.isEqualTo("MALFORMED_REQUEST");
		assertThat(fx.get(v.owner(), path).returnResult(Map.class).getResponseBody()).isEqualTo(next);

		List<String> audited = jdbc.queryForList("SELECT details::text FROM audit_events WHERE restaurant_id = ? "
				+ "AND action = 'BOOKING_SETTINGS_UPDATED'", String.class, v.id());
		assertThat(audited).singleElement().satisfies(d -> assertThat(d).contains("durationMinutes", "partySizeMax"));

		fx.get(fx.owner(), path).expectStatus().isNotFound();
		fx.put(fx.owner(), path, next).expectStatus().isNotFound();
		fx.get(fx.customer(), path).expectStatus().isForbidden();
	}
}
