package com.restaurantbooking.api.support;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.EntityExchangeResult;
import org.springframework.test.web.servlet.client.RestTestClient;

/** Helpers for calling the auth API in integration tests. */
public final class TestApi {

	public static final String PASSWORD = "correct horse battery";
	public static final String REFRESH_COOKIE = "rb_refresh";
	public static final String CSRF_HEADER = "X-CSRF-Guard";

	private static final AtomicLong SEQ = new AtomicLong();

	private final RestTestClient client;
	private final JdbcTemplate jdbc;

	public TestApi(RestTestClient client, JdbcTemplate jdbc) {
		this.client = client;
		this.jdbc = jdbc;
	}

	public static String uniqueEmail() {
		return "user-" + UUID.randomUUID().toString().substring(0, 8) + "-" + SEQ.incrementAndGet() + "@example.com";
	}

	public static Map<String, Object> registration(String accountType, String email) {
		Map<String, Object> body = new HashMap<>();
		body.put("accountType", accountType);
		body.put("email", email);
		body.put("password", PASSWORD);
		body.put("displayName", "Test User");
		return body;
	}

	public Session register(String accountType) {
		String email = uniqueEmail();
		EntityExchangeResult<Map> result = client.post().uri("/api/v1/auth/register")
				.contentType(MediaType.APPLICATION_JSON).body(registration(accountType, email))
				.exchange().expectStatus().isCreated().returnResult(Map.class);
		return session(result, email);
	}

	public Session login(String email, String password) {
		EntityExchangeResult<Map> result = client.post().uri("/api/v1/auth/login")
				.contentType(MediaType.APPLICATION_JSON).body(Map.of("email", email, "password", password))
				.exchange().expectStatus().isOk().returnResult(Map.class);
		return session(result, email);
	}

	public RestTestClient.ResponseSpec refresh(String refreshToken) {
		return client.post().uri("/api/v1/auth/refresh").cookie(REFRESH_COOKIE, refreshToken).header(CSRF_HEADER, "1").exchange();
	}

	public void suspend(UUID userId) {
		assertThat(jdbc.update("UPDATE users SET status = 'SUSPENDED' WHERE id = ?", userId)).isEqualTo(1);
	}

	public static String refreshCookieValue(EntityExchangeResult<?> result) {
		ResponseCookie cookie = result.getResponseCookies().getFirst(REFRESH_COOKIE);
		assertThat(cookie).as("rb_refresh cookie").isNotNull();
		return cookie.getValue();
	}

	@SuppressWarnings("unchecked")
	private static Session session(EntityExchangeResult<Map> result, String email) {
		Map<String, Object> body = result.getResponseBody();
		Map<String, Object> user = (Map<String, Object>) body.get("user");
		return new Session((String) body.get("accessToken"), refreshCookieValue(result),
				UUID.fromString((String) user.get("id")), email, (String) user.get("role"));
	}

	public record Session(String accessToken, String refreshToken, UUID userId, String email, String role) {

		public String bearer() {
			return "Bearer " + accessToken;
		}
	}
}
