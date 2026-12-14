package com.restaurantbooking.api.identity;

import static org.assertj.core.api.Assertions.assertThat;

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
class LoginIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private TestApi api;

	@BeforeEach
	void setUp() {
		api = new TestApi(client, jdbc);
	}

	@Test // TC-005
	void signsInWithEmailInAnyCase() {
		TestApi.Session registered = api.register("CUSTOMER");

		TestApi.Session session = api.login(registered.email().toUpperCase(), TestApi.PASSWORD);

		assertThat(session.userId()).isEqualTo(registered.userId());
		assertThat(session.accessToken()).isNotBlank();
		assertThat(session.refreshToken()).isNotBlank().isNotEqualTo(registered.refreshToken());
	}

	@Test // TC-006
	void wrongPasswordAndUnknownEmailAreIndistinguishable() {
		TestApi.Session registered = api.register("CUSTOMER");

		Map<?, ?> wrongPassword = login(registered.email(), "wrong password!!").expectStatus().isUnauthorized()
				.returnResult(Map.class).getResponseBody();
		Map<?, ?> unknownEmail = login(TestApi.uniqueEmail(), "wrong password!!").expectStatus().isUnauthorized()
				.returnResult(Map.class).getResponseBody();

		assertThat(wrongPassword.get("code")).isEqualTo("INVALID_CREDENTIALS");
		assertThat(withoutInstance(wrongPassword)).isEqualTo(withoutInstance(unknownEmail));
	}

	@Test // TC-007
	void suspendedAccountIsDeniedOnlyAfterCorrectPassword() {
		TestApi.Session registered = api.register("CUSTOMER");
		api.suspend(registered.userId());

		login(registered.email(), TestApi.PASSWORD).expectStatus().isForbidden()
				.expectBody().jsonPath("$.code").isEqualTo("ACCOUNT_SUSPENDED");
		login(registered.email(), "wrong password!!").expectStatus().isUnauthorized()
				.expectBody().jsonPath("$.code").isEqualTo("INVALID_CREDENTIALS");
	}

	@Test // TC-008
	void sixthAttemptInWindowIsRateLimited() {
		TestApi.Session registered = api.register("CUSTOMER");
		for (int i = 0; i < 5; i++) {
			login(registered.email(), "wrong password!!").expectStatus().isUnauthorized();
		}

		login(registered.email(), TestApi.PASSWORD).expectStatus().isEqualTo(429)
				.expectHeader().exists("Retry-After")
				.expectBody().jsonPath("$.code").isEqualTo("RATE_LIMITED");
	}

	@Test // TC-036
	void perAccountLimitCannotBeBypassedByRotatingForwardedFor() {
		TestApi.Session registered = api.register("CUSTOMER");
		for (int i = 0; i < 20; i++) {
			// Each attempt claims a different client IP, so the per-IP limit never triggers.
			login(registered.email(), "wrong password!!", "203.0.113." + (i + 1)).expectStatus().isUnauthorized();
		}

		login(registered.email(), TestApi.PASSWORD, "198.51.100.200").expectStatus().isEqualTo(429)
				.expectBody().jsonPath("$.code").isEqualTo("RATE_LIMITED");
	}

	private RestTestClient.ResponseSpec login(String email, String password, String forwardedFor) {
		return client.post().uri("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.header("X-Forwarded-For", forwardedFor)
				.body(Map.of("email", email, "password", password)).exchange();
	}

	private RestTestClient.ResponseSpec login(String email, String password) {
		return client.post().uri("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("email", email, "password", password)).exchange();
	}

	private static Map<?, ?> withoutInstance(Map<?, ?> body) {
		Map<Object, Object> copy = new java.util.HashMap<>(body);
		copy.remove("instance");
		return copy;
	}
}
