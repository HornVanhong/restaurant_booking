package com.restaurantbooking.api.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Images;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

/** Who may call what (NFR-001, SPEC-007 §2.2). A new endpoint fails the build until it is listed here. */
@IntegrationTest
class AuthorizationMatrixIT {

	private enum Access {
		/** Anyone, signed in or not. */
		PUBLIC,
		/** Any signed-in account. */
		SIGNED_IN,
		/** Customers, each seeing their own. */
		CUSTOMER,
		/** The customer who owns the reservation in the path. */
		CUSTOMER_OF_RESERVATION,
		/** Restaurant owners, each seeing their own. */
		OWNER,
		/** An owner of the restaurant in the path. */
		OWNER_OF_RESTAURANT, ADMIN
	}

	private static final Map<String, Access> TABLE = table();

	private static Map<String, Access> table() {
		Map<String, Access> t = new LinkedHashMap<>();
		add(t, Access.PUBLIC, "POST /api/v1/auth/register", "POST /api/v1/auth/login", "POST /api/v1/auth/refresh",
				"POST /api/v1/auth/logout", "POST /api/v1/auth/password-reset", "GET /api/v1/restaurants",
				"GET /api/v1/restaurants/{slug}", "GET /api/v1/restaurants/{slug}/menu",
				"GET /api/v1/restaurants/{slug}/availability", "GET /api/v1/cuisines", "GET /api/v1/media/{key}");
		add(t, Access.SIGNED_IN, "GET /api/v1/me", "PATCH /api/v1/me");
		add(t, Access.CUSTOMER, "POST /api/v1/restaurants/{slug}/reservations", "GET /api/v1/me/reservations");
		add(t, Access.CUSTOMER_OF_RESERVATION, "GET /api/v1/me/reservations/{id}",
				"POST /api/v1/me/reservations/{id}/cancel");
		add(t, Access.OWNER, "GET /api/v1/owner/restaurants", "POST /api/v1/owner/restaurants");
		String r = "/api/v1/owner/restaurants/{id}";
		String m = "/api/v1/owner/restaurants/{restaurantId}";
		add(t, Access.OWNER_OF_RESTAURANT, "GET " + r, "PATCH " + r, "POST " + r + "/submit", "GET " + r + "/hours",
				"PUT " + r + "/hours", "GET " + r + "/hours/exceptions", "PUT " + r + "/hours/exceptions/{date}",
				"DELETE " + r + "/hours/exceptions/{date}", "GET " + r + "/booking-settings",
				"PUT " + r + "/booking-settings", "GET " + r + "/tables", "POST " + r + "/tables",
				"PATCH " + r + "/tables/{tableId}", "DELETE " + r + "/tables/{tableId}", "GET " + r + "/analytics",
				"GET " + r + "/reservations", "POST " + r + "/reservations", "GET " + r + "/reservations/{reservationId}",
				"POST " + r + "/reservations/{reservationId}/cancel",
				"POST " + r + "/reservations/{reservationId}/complete",
				"POST " + r + "/reservations/{reservationId}/no-show", "GET " + m + "/images", "POST " + m + "/images",
				"PATCH " + m + "/images/{imageId}", "DELETE " + m + "/images/{imageId}",
				"POST " + m + "/images/{imageId}/cover", "PUT " + m + "/images/order", "GET " + m + "/menu",
				"POST " + m + "/menu/sections", "PATCH " + m + "/menu/sections/{sectionId}",
				"DELETE " + m + "/menu/sections/{sectionId}", "PUT " + m + "/menu/sections/order",
				"POST " + m + "/menu/sections/{sectionId}/items", "PUT " + m + "/menu/sections/{sectionId}/items/order",
				"PATCH " + m + "/menu/items/{itemId}", "DELETE " + m + "/menu/items/{itemId}", "GET " + r + "/telegram",
				"POST " + r + "/telegram/link-codes", "DELETE " + r + "/telegram/chats/{chatId}");
		String a = "/api/v1/admin";
		add(t, Access.ADMIN, "GET " + a + "/restaurants", "GET " + a + "/restaurants/{id}",
				"GET " + a + "/restaurants/{id}/content", "POST " + a + "/restaurants/{id}/approve",
				"POST " + a + "/restaurants/{id}/reject", "POST " + a + "/restaurants/{id}/suspend",
				"POST " + a + "/restaurants/{id}/reinstate", "GET " + a + "/cuisines", "POST " + a + "/cuisines",
				"PATCH " + a + "/cuisines/{id}", "DELETE " + a + "/cuisines/{id}", "GET " + a + "/users",
				"POST " + a + "/users", "GET " + a + "/users/{id}", "POST " + a + "/users/{id}/suspend",
				"POST " + a + "/users/{id}/reactivate", "POST " + a + "/users/{id}/delete", "POST " + a + "/users/{id}/password-reset",
				"GET " + a + "/reservations", "POST " + a + "/reservations/{id}/cancel", "GET " + a + "/statistics",
				"GET " + a + "/audit-events");
		return t;
	}

	private static void add(Map<String, Access> table, Access access, String... endpoints) {
		for (String endpoint : endpoints) {
			table.put(endpoint, access);
		}
	}

	private enum Caller {
		ANONYMOUS, CUSTOMER, OTHER_CUSTOMER, OWNER, OTHER_OWNER, ADMIN
	}

	/** The refusal a caller must get, or null when the call is allowed. */
	private static String refusal(Access access, Caller caller) {
		if (access == Access.PUBLIC) {
			return null;
		}
		if (caller == Caller.ANONYMOUS) {
			return "401 UNAUTHENTICATED";
		}
		boolean customer = caller == Caller.CUSTOMER || caller == Caller.OTHER_CUSTOMER;
		boolean owner = caller == Caller.OWNER || caller == Caller.OTHER_OWNER;
		return switch (access) {
			case SIGNED_IN, PUBLIC -> null;
			case CUSTOMER -> customer ? null : "403 FORBIDDEN";
			case CUSTOMER_OF_RESERVATION -> !customer ? "403 FORBIDDEN"
					: caller == Caller.OTHER_CUSTOMER ? "404 NOT_FOUND" : null;
			case OWNER -> owner ? null : "403 FORBIDDEN";
			case OWNER_OF_RESTAURANT -> !owner ? "403 FORBIDDEN"
					: caller == Caller.OTHER_OWNER ? "404 NOT_FOUND" : null;
			case ADMIN -> caller == Caller.ADMIN ? null : "403 FORBIDDEN";
		};
	}

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	@Qualifier("requestMappingHandlerMapping")
	private RequestMappingHandlerMapping mappings;

	@Test // TC-185
	void everyMappedEndpointHasAStatedAccessRule() {
		assertThat(new TreeSet<>(Endpoints.mapped(mappings).keySet())).isEqualTo(new TreeSet<>(TABLE.keySet()));
	}

	@Test // TC-186
	void everyEndpointRefusesTheWrongCallersAndChangesNothing() {
		SecurityFixture fixture = new SecurityFixture(new Bookings(client, jdbc));
		SoftAssertions softly = new SoftAssertions();

		String before = databaseState();
		TABLE.forEach((endpoint, access) -> {
			for (Caller caller : Caller.values()) {
				String expected = refusal(access, caller);
				if (expected != null) {
					softly.assertThat(call(fixture, endpoint, caller)).as("%s as %s", endpoint, caller).isEqualTo(expected);
				}
			}
		});
		softly.assertThat(databaseState()).as("data after the refused calls").isEqualTo(before);

		// Allowed calls run afterwards, deletions last and items before their section, so each finds its target.
		List<String> order = new ArrayList<>(TABLE.keySet());
		order.sort(Comparator.comparingInt((String e) -> e.startsWith("DELETE") ? 1 : 0)
				.thenComparingInt(e -> e.startsWith("DELETE") && e.contains("/sections/{sectionId}") ? 1 : 0));
		for (String endpoint : order) {
			for (Caller caller : Caller.values()) {
				if (refusal(TABLE.get(endpoint), caller) != null) {
					continue;
				}
				// An allowed call may still fail on its empty body or the current status, but never on who is asking.
				softly.assertThat(call(fixture, endpoint, caller)).as("%s as %s", endpoint, caller)
						.doesNotContain("UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "INTERNAL_ERROR");
			}
		}
		softly.assertAll();
	}

	private static TestApi.Session session(SecurityFixture f, Caller caller) {
		return switch (caller) {
			case ANONYMOUS -> null;
			case CUSTOMER -> f.customer;
			case OTHER_CUSTOMER -> f.otherCustomer;
			case OWNER -> f.owner;
			case OTHER_OWNER -> f.otherOwner;
			case ADMIN -> f.admin;
		};
	}

	/** `"status CODE"`, or just the status for a success. Bodies are empty objects, or a real file for the upload. */
	private String call(SecurityFixture fixture, String endpoint, Caller caller) {
		String[] parts = endpoint.split(" ");
		var spec = client.method(HttpMethod.valueOf(parts[0])).uri(fixture.path(parts[1]));
		TestApi.Session session = session(fixture, caller);
		if (session != null) {
			spec.header("Authorization", session.bearer());
		}
		if (parts[1].startsWith("/api/v1/auth/")) {
			spec.header(TestApi.CSRF_HEADER, "1");
		}
		RestTestClient.ResponseSpec response;
		if (parts[0].equals("GET") || parts[0].equals("DELETE")) {
			response = spec.exchange();
		}
		else if (endpoint.startsWith("POST ") && endpoint.endsWith("/images")) {
			var file = new LinkedMultiValueMap<String, Object>();
			file.add("file", new ByteArrayResource(Images.png()) {
				@Override
				public String getFilename() {
					return "a.png";
				}
			});
			file.add("altText", "Room");
			response = spec.contentType(MediaType.MULTIPART_FORM_DATA).body(file).exchange();
		}
		else {
			response = spec.contentType(MediaType.APPLICATION_JSON).body("{}").exchange();
		}
		var result = response.returnResult(byte[].class);
		int status = result.getStatus().value();
		byte[] body = result.getResponseBodyContent();
		if (status < 400 || body == null) {
			return String.valueOf(status);
		}
		var code = java.util.regex.Pattern.compile("\"code\"\\s*:\\s*\"([A-Z_]+)\"").matcher(new String(body));
		return code.find() ? status + " " + code.group(1) : String.valueOf(status);
	}

	/**
	 * Written by the alert sender and the Telegram poller on their own threads (SPEC-011 §2.6), so they may change
	 * during this test for reasons unrelated to it. The chats themselves are compared without their delivery result.
	 */
	private static final java.util.Set<String> BACKGROUND = java.util.Set.of("notifications", "telegram_poll_state");

	private String databaseState() {
		StringBuilder state = new StringBuilder();
		for (String table : jdbc.queryForList(
				"SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1",
				String.class)) {
			if (BACKGROUND.contains(table)) {
				continue;
			}
			state.append(table).append('=').append(jdbc.queryForObject(
					"SELECT md5(coalesce(string_agg(t::text, ',' ORDER BY t::text), '')) FROM "
							+ (table.equals("telegram_chats")
									? "(SELECT id, restaurant_id, chat_id, chat_type, title, locale FROM telegram_chats)"
									: table) + " t",
					String.class)).append('\n');
		}
		return state.toString();
	}
}
