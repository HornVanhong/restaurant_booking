package com.restaurantbooking.api.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.EntityExchangeResult;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class RegistrationIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private TestApi api;

	@BeforeEach
	void setUp() {
		api = new TestApi(client, jdbc);
	}

	@Test // TC-001
	void registersCustomerAndSignsIn() {
		String email = TestApi.uniqueEmail();
		Map<String, Object> body = TestApi.registration("CUSTOMER", email);
		body.put("phone", "+85512345678");

		EntityExchangeResult<byte[]> result = post(body).expectStatus().isCreated()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_JSON)
				.expectBody()
				.jsonPath("$.tokenType").isEqualTo("Bearer")
				.jsonPath("$.expiresIn").isEqualTo(900)
				.jsonPath("$.accessToken").isNotEmpty()
				.jsonPath("$.user.email").isEqualTo(email)
				.jsonPath("$.user.role").isEqualTo("CUSTOMER")
				.jsonPath("$.user.phone").isEqualTo("+85512345678")
				.jsonPath("$.user.preferredLocale").isEqualTo("en")
				.returnResult();

		ResponseCookie cookie = result.getResponseCookies().getFirst(TestApi.REFRESH_COOKIE);
		assertThat(cookie).isNotNull();
		assertThat(cookie.isHttpOnly()).isTrue();
		assertThat(cookie.isSecure()).isTrue();
		assertThat(cookie.getSameSite()).isEqualTo("Strict");
		assertThat(cookie.getPath()).isEqualTo("/api/v1/auth");
		assertThat(cookie.getMaxAge().toDays()).isBetween(13L, 14L);
		assertThat(countUsers(email)).isEqualTo(1);
	}

	@Test // TC-002
	void rejectsDuplicateEmailIgnoringCaseAndSpaces() {
		String email = TestApi.uniqueEmail();
		post(TestApi.registration("CUSTOMER", email)).expectStatus().isCreated();

		post(TestApi.registration("CUSTOMER", "  " + email.toUpperCase() + " ")).expectStatus().isEqualTo(409)
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody().jsonPath("$.code").isEqualTo("EMAIL_ALREADY_REGISTERED");

		assertThat(countUsers(email)).isEqualTo(1);
	}

	@Test // TC-003
	void rejectsInvalidFieldsWithFieldErrors() {
		Map<String, Object> body = TestApi.registration("CUSTOMER", "not-an-email");
		body.put("password", "short");
		body.put("displayName", " ");
		body.put("phone", "abc");

		post(body).expectStatus().isBadRequest()
				.expectBody()
				.jsonPath("$.code").isEqualTo("VALIDATION_FAILED")
				.jsonPath("$.errors[?(@.field == 'email')]").exists()
				.jsonPath("$.errors[?(@.field == 'password')]").exists()
				.jsonPath("$.errors[?(@.field == 'displayName')]").exists()
				.jsonPath("$.errors[?(@.field == 'phone')]").exists();
	}

	@Test // TC-003: BCrypt input limit is bytes, not characters
	void rejectsPasswordOverSeventyTwoBytes() {
		String email = TestApi.uniqueEmail();
		Map<String, Object> body = TestApi.registration("CUSTOMER", email);
		body.put("password", "ក".repeat(25)); // 25 characters, 75 UTF-8 bytes

		post(body).expectStatus().isBadRequest()
				.expectBody().jsonPath("$.errors[0].field").isEqualTo("password");
		assertThat(countUsers(email)).isZero();
	}

	@Test // TC-004
	void storesOnlyBcryptHash() {
		TestApi.Session session = api.register("CUSTOMER");

		String hash = jdbc.queryForObject("SELECT password_hash FROM users WHERE id = ?", String.class, session.userId());
		assertThat(hash).startsWith("$2a$12$").doesNotContain(TestApi.PASSWORD);

		client.get().uri("/api/v1/me").header("Authorization", session.bearer()).exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.passwordHash").doesNotExist().jsonPath("$.password").doesNotExist();
	}

	@Test // TC-011
	void registersRestaurantOwner() {
		TestApi.Session session = api.register("RESTAURANT_OWNER");

		assertThat(session.role()).isEqualTo("RESTAURANT_OWNER");
		assertThat(jdbc.queryForObject("SELECT role FROM users WHERE id = ?", String.class, session.userId()))
				.isEqualTo("RESTAURANT_OWNER");
	}

	@Test // TC-012
	void cannotSelfRegisterAsAdmin() {
		String viaAccountType = TestApi.uniqueEmail();
		post(TestApi.registration("ADMIN", viaAccountType)).expectStatus().isBadRequest()
				.expectBody().jsonPath("$.code").isEqualTo("MALFORMED_REQUEST");

		String viaRoleField = TestApi.uniqueEmail();
		Map<String, Object> body = TestApi.registration("CUSTOMER", viaRoleField);
		body.put("role", "ADMIN");
		post(body).expectStatus().isBadRequest();

		assertThat(countUsers(viaAccountType)).isZero();
		assertThat(countUsers(viaRoleField)).isZero();
	}

	private RestTestClient.ResponseSpec post(Map<String, Object> body) {
		return client.post().uri("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).body(body).exchange();
	}

	private int countUsers(String email) {
		return jdbc.queryForObject("SELECT count(*) FROM users WHERE email = lower(btrim(?))", Integer.class, email);
	}
}
