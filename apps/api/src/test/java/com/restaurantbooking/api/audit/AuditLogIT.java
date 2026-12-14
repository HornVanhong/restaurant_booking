package com.restaurantbooking.api.audit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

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
class AuditLogIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-068
	@SuppressWarnings("unchecked")
	void sensitiveChangesAreAuditedWithoutPersonalDataInAnAppendOnlyLog() {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi.Session owner = fx.owner();
		TestApi.Session admin = fx.admin();
		String token = Restaurants.token();
		UUID id = fx.completeDraft(owner, "Audited " + token, fx.cuisine(admin, "Audit " + token));
		fx.patch(owner, "/api/v1/owner/restaurants/" + id, Map.of("phone", "+85599887766", "description",
				"Private note " + token)).expectStatus().isOk();
		fx.post(owner, "/api/v1/owner/restaurants/" + id + "/submit", null).expectStatus().isOk();
		fx.post(admin, "/api/v1/admin/restaurants/" + id + "/reject", Map.of("reason", "Blurry photos")).expectStatus().isOk();

		Map<?, ?> page = fx.get(admin, "/api/v1/admin/audit-events?restaurantId=" + id).expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		List<Map<String, Object>> events = (List<Map<String, Object>>) page.get("items");
		assertThat(events).extracting(e -> e.get("action")).containsExactly("RESTAURANT_REJECTED",
				"RESTAURANT_SUBMITTED", "RESTAURANT_UPDATED", "HOURS_UPDATED", "RESTAURANT_CREATED");
		Map<String, Object> rejected = events.get(0);
		Restaurants.assertKeys(rejected, "id", "occurredAt", "actorUserId", "actorRole", "actorName", "action",
				"targetType", "targetId", "targetName", "restaurantId", "restaurantName", "details");
		assertThat(rejected).containsEntry("actorUserId", admin.userId().toString()).containsEntry("actorRole", "ADMIN")
				.containsEntry("targetType", "RESTAURANT").containsEntry("targetId", id.toString());
		assertThat((Map<String, Object>) rejected.get("details")).containsEntry("reason", "Blurry photos")
				.containsEntry("from", "PENDING_REVIEW").containsEntry("to", "REJECTED");
		Map<String, Object> updated = events.get(2);
		assertThat(updated).containsEntry("actorUserId", owner.userId().toString())
				.containsEntry("actorRole", "RESTAURANT_OWNER");
		assertThat((Map<String, Object>) updated.get("details")).containsEntry("fields", List.of("description", "phone"));

		String everything = jdbc.queryForObject("SELECT string_agg(details::text, ' ') FROM audit_events "
				+ "WHERE restaurant_id = ?", String.class, id);
		assertThat(everything).doesNotContain("+85599887766", "Private note", owner.email(), "+85512345678");

		fx.get(admin, "/api/v1/admin/audit-events?restaurantId=" + id + "&action=RESTAURANT_SUBMITTED").expectStatus()
				.isOk().expectBody().jsonPath("$.totalElements").isEqualTo(1);
		fx.get(admin, "/api/v1/admin/audit-events?action=NOPE").expectStatus().isBadRequest();
		fx.get(owner, "/api/v1/admin/audit-events").expectStatus().isForbidden();

		assertThatThrownBy(() -> jdbc.update("UPDATE audit_events SET action = 'X' WHERE restaurant_id = ?", id))
				.hasMessageContaining("append-only");
		assertThatThrownBy(() -> jdbc.update("DELETE FROM audit_events WHERE restaurant_id = ?", id))
				.hasMessageContaining("append-only");
	}
}
