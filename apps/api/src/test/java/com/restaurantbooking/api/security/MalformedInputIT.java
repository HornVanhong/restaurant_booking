package com.restaurantbooking.api.security;

import java.util.Arrays;

import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

/** TC-187: bad input is answered with a problem document that says nothing about the inside (NFR-005). */
@IntegrationTest
class MalformedInputIT {

	private static final String[] INTERNALS = { "Exception", "org.springframework", "com.restaurantbooking", "\tat ",
			"SELECT ", "SQL", "hibernate", "jackson" };

	private static final String LONG_TEXT = "x".repeat(600);

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	@Qualifier("requestMappingHandlerMapping")
	private RequestMappingHandlerMapping mappings;

	@Test
	void everyEndpointAnswersBadInputSafely() {
		SecurityFixture fixture = new SecurityFixture(new Bookings(client, jdbc));
		SoftAssertions softly = new SoftAssertions();
		Endpoints.mapped(mappings).forEach((endpoint, handler) -> {
			String method = endpoint.substring(0, endpoint.indexOf(' '));
			String pattern = endpoint.substring(endpoint.indexOf(' ') + 1);
			TestApi.Session caller = caller(fixture, pattern);

			if (has(handler, PathVariable.class)) {
				for (String bad : new String[] { "not-a-uuid", "1' OR '1'='1", LONG_TEXT }) {
					String path = pattern.replaceAll("\\{[^}]+}", "{v}");
					Object[] values = new Object[path.split("\\{v}", -1).length - 1];
					Arrays.fill(values, bad);
					check(softly, endpoint + " path " + bad.substring(0, 6), true,
							request(method, path, values, caller, null, null));
				}
			}
			if (has(handler, RequestBody.class)) {
				String path = fixture.path(pattern);
				String[][] bodies = { { "application/json", "{\"broken\":" }, { "application/json", "{\"admin\":true}" },
						{ "application/json", "[1,2]" }, { "text/plain", "hello" } };
				for (String[] body : bodies) {
					check(softly, endpoint + " body " + body[1], true,
							request(method, path, new Object[0], caller, body[0], body[1]));
				}
			}
			if (method.equals("GET")) {
				String path = fixture.path(pattern) + "?page={a}&size={b}&from={c}&to={d}&status={e}&q={f}";
				Object[] values = { "-1", "100000", "yesterday", "2027-13-45", "NOPE", LONG_TEXT };
				check(softly, endpoint + " query", false, request(method, path, values, caller, null, null));
			}
		});
		softly.assertAll();
	}

	private static boolean has(HandlerMethod handler, Class<? extends java.lang.annotation.Annotation> annotation) {
		return Arrays.stream(handler.getMethodParameters()).anyMatch(p -> p.hasParameterAnnotation(annotation));
	}

	private static TestApi.Session caller(SecurityFixture f, String pattern) {
		if (pattern.startsWith("/api/v1/admin")) {
			return f.admin;
		}
		if (pattern.startsWith("/api/v1/owner")) {
			return f.owner;
		}
		return f.customer;
	}

	private RestTestClient.ResponseSpec request(String method, String path, Object[] values, TestApi.Session caller,
			String contentType, String body) {
		var spec = client.method(HttpMethod.valueOf(method)).uri(path, values);
		spec.header("Authorization", caller.bearer());
		spec.header(TestApi.CSRF_HEADER, "1");
		if (body == null) {
			return spec.exchange();
		}
		spec.header(HttpHeaders.CONTENT_TYPE, contentType);
		return spec.body(body.getBytes()).exchange();
	}

	private static void check(SoftAssertions softly, String what, boolean mustFail, RestTestClient.ResponseSpec response) {
		var result = response.returnResult(byte[].class);
		int status = result.getStatus().value();
		byte[] bytes = result.getResponseBodyContent();
		String body = bytes == null ? "" : new String(bytes);
		softly.assertThat(status).as(what + " → " + body).isLessThan(500);
		if (mustFail) {
			softly.assertThat(status).as(what + " is refused → " + body).isGreaterThanOrEqualTo(400);
		}
		if (status >= 400) {
			softly.assertThat(String.valueOf(result.getResponseHeaders().getContentType())).as(what + " type")
					.startsWith("application/problem+json");
			softly.assertThat(body).as(what).doesNotContain(INTERNALS);
		}
	}
}
