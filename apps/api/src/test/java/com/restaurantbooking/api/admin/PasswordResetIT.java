package com.restaurantbooking.api.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class PasswordResetIT {

	private static final String NEW = AdminFixtures.NEW_PASSWORD;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@LocalServerPort
	private int port;

	private AdminFixtures admin() {
		return new AdminFixtures(client, jdbc);
	}

	private RestTestClient.ResponseSpec login(String email, String password) {
		return client.post().uri("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("email", email, "password", password)).exchange();
	}

	@Test // TC-163
	void theLinkSetsANewPasswordOnceAndEndsSessions() {
		AdminFixtures admin = admin();
		TestApi.Session customer = admin.fx().customer();
		String token = admin.issueLink(customer.userId());
		assertThat(jdbc.queryForObject("SELECT token_hash FROM password_reset_tokens WHERE user_id = ?", String.class,
				customer.userId())).hasSize(64).isNotEqualTo(token);
		login(customer.email(), TestApi.PASSWORD).expectStatus().isOk(); // still valid until the link is used

		admin.reset(token, NEW, AdminFixtures.address()).expectStatus().isNoContent();

		login(customer.email(), NEW).expectStatus().isOk();
		login(customer.email(), TestApi.PASSWORD).expectStatus().isUnauthorized();
		admin.fx().api().refresh(customer.refreshToken()).expectStatus().isUnauthorized();
		assertThat(jdbc.queryForList("SELECT action FROM audit_events WHERE target_id = ? ORDER BY occurred_at",
				String.class, customer.userId())).containsExactly("PASSWORD_RESET_ISSUED", "PASSWORD_RESET_COMPLETED");
		assertThat(jdbc.queryForList("SELECT details::text FROM audit_events WHERE target_id = ?", String.class,
				customer.userId())).containsOnly("{}");
	}

	@Test // TC-164
	void everyUnusableLinkAnswersTheSame() {
		AdminFixtures admin = admin();
		Restaurants fx = admin.fx();
		TestApi.Session customer = fx.customer();

		String replaced = admin.issueLink(customer.userId());
		String current = admin.issueLink(customer.userId());
		List<String> bodies = new ArrayList<>();
		bodies.add(refused(admin, replaced));
		bodies.add(refused(admin, "not-a-token"));

		admin.reset(current, "short", AdminFixtures.address()).expectStatus().isBadRequest().expectBody()
				.jsonPath("$.code").isEqualTo("VALIDATION_FAILED").jsonPath("$.errors[0].field").isEqualTo("password");
		admin.reset(current, NEW, AdminFixtures.address()).expectStatus().isNoContent(); // the weak try kept the link
		bodies.add(refused(admin, current));

		String expired = admin.issueLink(customer.userId());
		jdbc.update("UPDATE password_reset_tokens SET expires_at = now() - interval '1 second' "
				+ "WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL", customer.userId());
		bodies.add(refused(admin, expired));

		String suspended = admin.issueLink(customer.userId());
		fx.post(fx.admin(), "/api/v1/admin/users/" + customer.userId() + "/suspend", Map.of("reason", "x")).expectStatus()
				.isOk();
		bodies.add(refused(admin, suspended));
		fx.post(fx.admin(), "/api/v1/admin/users/" + customer.userId() + "/password-reset", null).expectStatus()
				.isEqualTo(409);

		assertThat(bodies).containsOnly(bodies.get(0));
	}

	@Test // TC-164
	void oneOfTwoSimultaneousUsesWinsAndAttemptsAreLimited() throws Exception {
		AdminFixtures admin = admin();
		TestApi.Session customer = admin.fx().customer();
		String token = admin.issueLink(customer.userId());
		String body = "{\"token\":\"" + token + "\",\"password\":\"" + NEW + "\"}";
		Bookings.Call call = new Bookings.Call("POST", "/api/v1/auth/password-reset", "Bearer", body, null);

		// A request with a token in the header would be rejected, so these calls send no credentials.
		List<Bookings.Result> results = Bookings.concurrently(port, List.of(anonymous(call), anonymous(call)));

		assertThat(results).extracting(Bookings.Result::status).containsExactlyInAnyOrder(204, 400);

		String address = AdminFixtures.address();
		for (int i = 0; i < 10; i++) {
			admin.reset("guess-" + i, NEW, address).expectStatus().isBadRequest();
		}
		admin.reset("guess-11", NEW, address).expectStatus().isEqualTo(429).expectHeader().exists("Retry-After");
	}

	private static Bookings.Call anonymous(Bookings.Call call) {
		return new Bookings.Call(call.method(), call.path(), "", call.json(), null);
	}

	private static String refused(AdminFixtures admin, String token) {
		return admin.reset(token, NEW, AdminFixtures.address()).expectStatus().isBadRequest().expectBody(String.class)
				.returnResult().getResponseBody();
	}
}
