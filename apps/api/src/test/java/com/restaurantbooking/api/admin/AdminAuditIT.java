package com.restaurantbooking.api.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.ZoneId;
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
@SuppressWarnings("unchecked")
class AdminAuditIT {

	private static final String AUDIT = "/api/v1/admin/audit-events";

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private static List<Map<String, Object>> events(Restaurants fx, String query) {
		return (List<Map<String, Object>>) fx.get(fx.admin(), AUDIT + query).expectStatus().isOk().returnResult(Map.class)
				.getResponseBody().get("items");
	}

	@Test // TC-162
	void filtersByActorRestaurantActionAndDateAndNamesWhoDidWhat() {
		AdminFixtures admin = new AdminFixtures(client, jdbc);
		Restaurants fx = admin.fx();
		TestApi.Session actor = admin.newAdmin();
		TestApi.Session owner = fx.owner();
		String name = "Audited " + Restaurants.token();
		UUID id = fx.approved(owner, fx.admin(), name, fx.cuisine(fx.admin(), "Audit " + Restaurants.token()));
		TestApi.Session customer = fx.customer();
		fx.post(actor, "/api/v1/admin/restaurants/" + id + "/suspend", Map.of("reason", "Hygiene")).expectStatus().isOk();
		fx.post(actor, "/api/v1/admin/users/" + customer.userId() + "/suspend", Map.of("reason", "Spam")).expectStatus()
				.isOk();
		LocalDate today = LocalDate.now(ZoneId.of("Asia/Phnom_Penh"));

		List<Map<String, Object>> mine = events(fx, "?actorId=" + actor.userId());

		assertThat(mine).extracting(e -> e.get("action")).containsExactly("USER_SUSPENDED", "RESTAURANT_SUSPENDED",
				"PASSWORD_RESET_COMPLETED");
		assertThat(mine.get(0)).containsEntry("actorName", "Second Admin").containsEntry("targetName", "Test User")
				.containsEntry("restaurantName", null);
		assertThat(mine.get(1)).containsEntry("restaurantName", name).containsEntry("targetName", null)
				.containsEntry("actorRole", "ADMIN");
		assertThat(events(fx, "?restaurantId=" + id + "&action=RESTAURANT_SUSPENDED&from=" + today.minusDays(1) + "&to="
				+ today.plusDays(1))).hasSize(1);
		assertThat(events(fx, "?actorId=" + actor.userId() + "&to=" + today.minusDays(2))).isEmpty();
		assertThat(events(fx, "?actorId=" + actor.userId() + "&from=" + today.plusDays(2))).isEmpty();
		fx.get(fx.admin(), AUDIT + "?from=2027-01-02&to=2027-01-01").expectStatus().isBadRequest();
		fx.get(fx.admin(), AUDIT + "?actorId=me").expectStatus().isBadRequest();
		fx.post(fx.admin(), AUDIT, Map.of()).expectStatus().isEqualTo(405);
		fx.delete(fx.admin(), AUDIT + "/" + mine.get(0).get("id")).expectStatus().isNotFound();

		assertThat(jdbc.queryForList("SELECT details::text FROM audit_events", String.class)).noneMatch(
				d -> d.contains("@") || d.contains("+855") || d.contains("password") || d.contains("token"));
	}
}
