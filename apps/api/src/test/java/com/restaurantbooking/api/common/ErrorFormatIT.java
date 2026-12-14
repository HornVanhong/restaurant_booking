package com.restaurantbooking.api.common;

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
class ErrorFormatIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private String bearer;

	@BeforeEach
	void setUp() {
		bearer = new TestApi(client, jdbc).register("CUSTOMER").bearer();
	}

	@Test // TC-029
	void unknownPathIsProblemDetails() {
		client.get().uri("/api/v1/does-not-exist").header("Authorization", bearer).exchange()
				.expectStatus().isNotFound()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody().jsonPath("$.code").isEqualTo("NOT_FOUND")
				.jsonPath("$.status").isEqualTo(404)
				.jsonPath("$.instance").isEqualTo("/api/v1/does-not-exist");
	}

	@Test // TC-029
	void malformedJsonIsProblemDetailsWithoutParserInternals() {
		String body = client.post().uri("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).body("{\"email\":")
				.exchange().expectStatus().isBadRequest()
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody(String.class).returnResult().getResponseBody();

		org.assertj.core.api.Assertions.assertThat(body).contains("MALFORMED_REQUEST")
				.doesNotContainIgnoringCase("jackson").doesNotContain("Exception").doesNotContain("line:");
	}

	@Test // TC-029
	void wrongMethodIsProblemDetails() {
		client.get().uri("/api/v1/auth/login").header("Authorization", bearer).exchange()
				.expectStatus().isEqualTo(405)
				.expectBody().jsonPath("$.code").isEqualTo("METHOD_NOT_ALLOWED");
	}

	@Test // TC-029
	void unexpectedErrorHidesInternals() {
		String body = client.get().uri("/api/v1/test-support/failure").header("Authorization", bearer).exchange()
				.expectStatus().isEqualTo(500)
				.expectHeader().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
				.expectBody(String.class).returnResult().getResponseBody();

		org.assertj.core.api.Assertions.assertThat(body).contains("INTERNAL_ERROR").contains("traceId")
				.doesNotContain("SELECT").doesNotContain("IllegalStateException").doesNotContain("at com.");
	}

	@Test // TC-029
	void validationErrorsListFields() {
		client.post().uri("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).body(Map.of("email", "", "password", ""))
				.exchange().expectStatus().isBadRequest()
				.expectBody().jsonPath("$.code").isEqualTo("VALIDATION_FAILED")
				.jsonPath("$.errors.length()").isEqualTo(2);
	}
}
