package com.restaurantbooking.api.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseCookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.EntityExchangeResult;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class RefreshTokenIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private TestApi api;

	@BeforeEach
	void setUp() {
		api = new TestApi(client, jdbc);
	}

	@Test // TC-014
	void refreshIssuesNewAccessTokenAndRotatesCookie() {
		TestApi.Session session = api.register("CUSTOMER");

		EntityExchangeResult<byte[]> result = api.refresh(session.refreshToken()).expectStatus().isOk()
				.expectBody().jsonPath("$.accessToken").isNotEmpty()
				.jsonPath("$.user.id").isEqualTo(session.userId().toString())
				.returnResult();

		assertThat(TestApi.refreshCookieValue(result)).isNotBlank().isNotEqualTo(session.refreshToken());
	}

	@Test // TC-015
	void reusingRotatedTokenAfterTheGracePeriodRevokesWholeSession() {
		TestApi.Session session = api.register("CUSTOMER");
		String newer = rotate(session.refreshToken());
		ageRotation(session, 11);

		expectRefused(session.refreshToken(), "REFRESH_TOKEN_REUSED");
		expectRefused(newer, "REFRESH_TOKEN_INVALID");
	}

	@Test // TC-147
	void justRotatedTokenIsAcceptedAgainWhileItsReplacementIsUnused() {
		TestApi.Session session = api.register("CUSTOMER");
		rotate(session.refreshToken()); // the response the browser never received
		ageRotation(session, 9);

		String second = rotate(session.refreshToken());
		String third = rotate(session.refreshToken()); // a second quick reload

		assertThat(third).isNotEqualTo(second);
		assertThat(usableTokens(session)).isEqualTo(1);
		rotate(third);
	}

	@Test // TC-148
	void replacementUseEndsTheGracePeriod() {
		TestApi.Session session = api.register("CUSTOMER");
		String replacement = rotate(session.refreshToken());
		String next = rotate(replacement);

		expectRefused(session.refreshToken(), "REFRESH_TOKEN_REUSED");
		expectRefused(next, "REFRESH_TOKEN_INVALID");
		assertThat(usableTokens(session)).isZero();
	}

	@Test // TC-148
	void presentingARetiredReplacementRevokesTheSession() {
		TestApi.Session session = api.register("CUSTOMER");
		String retired = rotate(session.refreshToken());
		String current = rotate(session.refreshToken());

		expectRefused(retired, "REFRESH_TOKEN_REUSED");
		expectRefused(current, "REFRESH_TOKEN_INVALID");
	}

	@Test // TC-148
	void gracePeriodDoesNotReviveALoggedOutSession() {
		TestApi.Session session = api.register("CUSTOMER");
		String replacement = rotate(session.refreshToken());
		client.post().uri("/api/v1/auth/logout").cookie(TestApi.REFRESH_COOKIE, replacement)
				.header(TestApi.CSRF_HEADER, "1").exchange().expectStatus().isNoContent();

		api.refresh(session.refreshToken()).expectStatus().isUnauthorized();
		assertThat(usableTokens(session)).isZero();
	}

	private String rotate(String token) {
		return TestApi.refreshCookieValue(api.refresh(token).expectStatus().isOk().returnResult(byte[].class));
	}

	private void expectRefused(String token, String code) {
		api.refresh(token).expectStatus().isUnauthorized().expectBody().jsonPath("$.code").isEqualTo(code);
	}

	/** Moves every rotation of the user back in time instead of waiting for the grace period. */
	private void ageRotation(TestApi.Session session, int seconds) {
		jdbc.update("UPDATE refresh_tokens SET used_at = used_at - make_interval(secs => ?) WHERE user_id = ?",
				seconds, session.userId());
	}

	private int usableTokens(TestApi.Session session) {
		return jdbc.queryForObject(
				"SELECT count(*) FROM refresh_tokens WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL",
				Integer.class, session.userId());
	}

	@Test // TC-017
	void missingUnknownOrExpiredTokenIsRejected() {
		client.post().uri("/api/v1/auth/refresh").header(TestApi.CSRF_HEADER, "1").exchange()
				.expectStatus().isUnauthorized().expectBody().jsonPath("$.code").isEqualTo("REFRESH_TOKEN_INVALID");
		api.refresh("not-a-real-token").expectStatus().isUnauthorized()
				.expectBody().jsonPath("$.code").isEqualTo("REFRESH_TOKEN_INVALID");

		TestApi.Session session = api.register("CUSTOMER");
		jdbc.update("UPDATE refresh_tokens SET expires_at = now() - interval '1 second' WHERE user_id = ?", session.userId());
		api.refresh(session.refreshToken()).expectStatus().isUnauthorized()
				.expectBody().jsonPath("$.code").isEqualTo("REFRESH_TOKEN_INVALID");
	}

	@Test // TC-018
	void logoutClearsCookieAndRevokesSession() {
		TestApi.Session session = api.register("CUSTOMER");

		EntityExchangeResult<Void> result = client.post().uri("/api/v1/auth/logout")
				.cookie(TestApi.REFRESH_COOKIE, session.refreshToken()).header(TestApi.CSRF_HEADER, "1")
				.exchange().expectStatus().isNoContent().returnResult(Void.class);

		ResponseCookie cleared = result.getResponseCookies().getFirst(TestApi.REFRESH_COOKIE);
		assertThat(cleared).isNotNull();
		assertThat(cleared.getMaxAge().isZero()).isTrue();
		assertThat(cleared.getValue()).isEmpty();
		api.refresh(session.refreshToken()).expectStatus().isUnauthorized();
	}

	@Test // TC-019
	void cookieEndpointsRequireCsrfHeader() {
		TestApi.Session session = api.register("CUSTOMER");

		for (String path : List.of("/api/v1/auth/refresh", "/api/v1/auth/logout")) {
			client.post().uri(path).cookie(TestApi.REFRESH_COOKIE, session.refreshToken()).exchange()
					.expectStatus().isForbidden().expectBody().jsonPath("$.code").isEqualTo("CSRF_HEADER_MISSING");
		}
		api.refresh(session.refreshToken()).expectStatus().isOk();
	}

	@Test // TC-020
	void suspendedUserCannotRefresh() {
		TestApi.Session session = api.register("CUSTOMER");
		api.suspend(session.userId());

		api.refresh(session.refreshToken()).expectStatus().isUnauthorized();

		Integer active = jdbc.queryForObject(
				"SELECT count(*) FROM refresh_tokens WHERE user_id = ? AND revoked_at IS NULL", Integer.class, session.userId());
		assertThat(active).isZero();
	}

	@Test // TC-028
	void storesOnlySha256OfRefreshToken() {
		TestApi.Session session = api.register("CUSTOMER");

		List<String> hashes = jdbc.queryForList("SELECT token_hash FROM refresh_tokens WHERE user_id = ?", String.class, session.userId());
		assertThat(hashes).hasSize(1);
		assertThat(hashes.get(0)).matches("[0-9a-f]{64}").isNotEqualTo(session.refreshToken());
		Integer rawStored = jdbc.queryForObject("SELECT count(*) FROM refresh_tokens WHERE token_hash = ?", Integer.class, session.refreshToken());
		assertThat(rawStored).isZero();
	}
}
