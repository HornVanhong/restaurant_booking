package com.restaurantbooking.api.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class ProfileIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private TestApi api;

	@BeforeEach
	void setUp() {
		api = new TestApi(client, jdbc);
	}

	@Test // TC-021
	void returnsOwnProfileAndRequiresAuthentication() {
		TestApi.Session session = api.register("CUSTOMER");

		client.get().uri("/api/v1/me").header("Authorization", session.bearer()).exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.id").isEqualTo(session.userId().toString())
				.jsonPath("$.email").isEqualTo(session.email());

		client.get().uri("/api/v1/me").exchange()
				.expectStatus().isUnauthorized()
				.expectHeader().valueEquals("WWW-Authenticate", "Bearer")
				.expectBody().jsonPath("$.code").isEqualTo("UNAUTHENTICATED");
	}

	@Test // TC-022
	void updatesPermittedFields() {
		TestApi.Session session = api.register("CUSTOMER");

		patch(session, Map.of("displayName", "Sokha", "phone", "+85598765432", "preferredLocale", "km"))
				.expectStatus().isOk()
				.expectBody().jsonPath("$.displayName").isEqualTo("Sokha")
				.jsonPath("$.phone").isEqualTo("+85598765432")
				.jsonPath("$.preferredLocale").isEqualTo("km");

		// Absent means unchanged: a PATCH without "phone" keeps the stored phone.
		patch(session, Map.of("preferredLocale", "en")).expectStatus().isOk() // BUG-002
				.expectBody().jsonPath("$.phone").isEqualTo("+85598765432");

		Map<String, Object> clearPhone = new HashMap<>();
		clearPhone.put("phone", null);
		patch(session, clearPhone).expectStatus().isOk()
				.expectBody().jsonPath("$.phone").doesNotExist().jsonPath("$.displayName").isEqualTo("Sokha");

		patch(session, Map.of("preferredLocale", "fr")).expectStatus().isBadRequest()
				.expectBody().jsonPath("$.errors[0].field").isEqualTo("preferredLocale");
	}

	@Test // TC-023
	void privilegedFieldsAndOtherUsersCannotBeChanged() {
		TestApi.Session a = api.register("CUSTOMER");
		TestApi.Session b = api.register("CUSTOMER");

		for (Map<String, Object> body : new Map[] {
				Map.of("role", "ADMIN"), Map.of("status", "ACTIVE"), Map.of("email", "taken@example.com"),
				Map.of("id", b.userId().toString(), "displayName", "Hacked") }) {
			patch(a, body).expectStatus().isBadRequest().expectBody().jsonPath("$.code").isEqualTo("MALFORMED_REQUEST");
		}

		Map<String, Object> rowA = jdbc.queryForMap("SELECT role, email, display_name FROM users WHERE id = ?", a.userId());
		Map<String, Object> rowB = jdbc.queryForMap("SELECT display_name FROM users WHERE id = ?", b.userId());
		assertThat(rowA).containsEntry("role", "CUSTOMER").containsEntry("email", a.email()).containsEntry("display_name", "Test User");
		assertThat(rowB).containsEntry("display_name", "Test User");
	}

	private RestTestClient.ResponseSpec patch(TestApi.Session session, Map<String, Object> body) {
		return client.patch().uri("/api/v1/me").header("Authorization", session.bearer())
				.contentType(MediaType.APPLICATION_JSON).body(body).exchange();
	}
}
