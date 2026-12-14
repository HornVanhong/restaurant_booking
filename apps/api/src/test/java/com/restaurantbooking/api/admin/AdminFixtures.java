package com.restaurantbooking.api.admin;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

/** Accounts and password links for the SPEC-006 tests. */
final class AdminFixtures {

	static final String NEW_PASSWORD = "a different passphrase";

	private static final AtomicInteger ADDRESS = new AtomicInteger();

	private final RestTestClient client;
	private final Restaurants fx;

	AdminFixtures(RestTestClient client, JdbcTemplate jdbc) {
		this.client = client;
		this.fx = new Restaurants(client, jdbc);
	}

	Restaurants fx() {
		return fx;
	}

	/** A client address of its own, so tests do not share the per-address reset limit. */
	static String address() {
		int n = ADDRESS.incrementAndGet();
		return "203.0." + (n / 250) + "." + (n % 250 + 1);
	}

	RestTestClient.ResponseSpec reset(String token, String password, String address) {
		return client.post().uri("/api/v1/auth/password-reset").header("X-Forwarded-For", address)
				.contentType(MediaType.APPLICATION_JSON).body(Map.of("token", token, "password", password)).exchange();
	}

	Map<?, ?> createAdmin(String email) {
		return fx.post(fx.admin(), "/api/v1/admin/users", Map.of("email", email, "displayName", "Second Admin"))
				.expectStatus().isCreated().returnResult(Map.class).getResponseBody();
	}

	/** A new administrator who has set a password with the link and signed in. */
	TestApi.Session newAdmin() {
		String email = TestApi.uniqueEmail();
		reset((String) createAdmin(email).get("resetToken"), NEW_PASSWORD, address()).expectStatus().isNoContent();
		return fx.api().login(email, NEW_PASSWORD);
	}

	String issueLink(UUID userId) {
		Map<?, ?> body = fx.post(fx.admin(), "/api/v1/admin/users/" + userId + "/password-reset", null).expectStatus()
				.isOk().returnResult(Map.class).getResponseBody();
		return (String) body.get("resetToken");
	}
}
