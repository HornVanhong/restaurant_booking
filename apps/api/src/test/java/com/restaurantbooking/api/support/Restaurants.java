package com.restaurantbooking.api.support;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

/**
 * Fixtures for SPEC-002 integration tests: owners, the bootstrap admin, cuisines and restaurants in any status.
 * All tests share one database, so names carry a unique token and assertions filter on it.
 */
public final class Restaurants {

	public static final String ADMIN_EMAIL = "admin@test.example";
	public static final String ADMIN_PASSWORD = "bootstrap-admin-password";

	private static final AtomicLong SEQ = new AtomicLong();

	private final RestTestClient client;
	private final JdbcTemplate jdbc;
	private final TestApi api;

	public Restaurants(RestTestClient client, JdbcTemplate jdbc) {
		this.client = client;
		this.jdbc = jdbc;
		this.api = new TestApi(client, jdbc);
	}

	/** A short token unique in this test run, usable in names and searches (letters only). */
	public static String token() {
		return "zq" + letters(RUN) + letters(SEQ.incrementAndGet());
	}

	private static final long RUN = Math.floorMod(UUID.randomUUID().getMostSignificantBits(), 26L * 26 * 26 * 26 * 26);

	private static String letters(long n) {
		StringBuilder out = new StringBuilder();
		do {
			out.append((char) ('a' + n % 26));
			n /= 26;
		} while (n > 0);
		return out.toString();
	}

	public TestApi api() {
		return api;
	}

	public TestApi.Session owner() {
		return api.register("RESTAURANT_OWNER");
	}

	public TestApi.Session customer() {
		return api.register("CUSTOMER");
	}

	/** Per database: a test with its own application context has its own. */
	private static final Map<Object, TestApi.Session> ADMINS = new java.util.concurrent.ConcurrentHashMap<>();

	/** One admin login per test JVM: the login rate limit (5/min) would otherwise reject repeated logins. */
	public synchronized TestApi.Session admin() {
		synchronized (Restaurants.class) {
			return ADMINS.computeIfAbsent(jdbc.getDataSource(), k -> api.login(ADMIN_EMAIL, ADMIN_PASSWORD));
		}
	}

	public UUID cuisine(TestApi.Session admin, String nameEn) {
		Map<?, ?> body = post(admin, "/api/v1/admin/cuisines", Map.of("nameEn", nameEn, "nameKm", "km-" + nameEn))
				.expectStatus().isCreated().returnResult(Map.class).getResponseBody();
		return UUID.fromString((String) body.get("id"));
	}

	public String cuisineSlug(UUID cuisineId) {
		return jdbc.queryForObject("SELECT slug FROM cuisines WHERE id = ?", String.class, cuisineId);
	}

	public UUID create(TestApi.Session owner, Map<String, ?> body) {
		Map<?, ?> created = post(owner, "/api/v1/owner/restaurants", body).expectStatus().isCreated()
				.returnResult(Map.class).getResponseBody();
		return UUID.fromString((String) created.get("id"));
	}

	public static Map<String, Object> completeProfile(String name, UUID cuisineId) {
		Map<String, Object> body = new HashMap<>();
		body.put("name", name);
		body.put("description", "Fresh food " + name);
		body.put("phone", "+85512345678");
		body.put("priceLevel", 2);
		body.put("address", Map.of("line", "12 Street 240", "locality", "Daun Penh", "province", "KH-12"));
		body.put("cuisineIds", List.of(cuisineId));
		return body;
	}

	public static Map<String, Object> weekly(Object... dayOpensCloses) {
		List<Map<String, Object>> intervals = new java.util.ArrayList<>();
		for (int i = 0; i < dayOpensCloses.length; i += 3) {
			intervals.add(Map.of("day", dayOpensCloses[i], "opens", dayOpensCloses[i + 1], "closes", dayOpensCloses[i + 2]));
		}
		return Map.of("weekly", intervals);
	}

	/** A DRAFT restaurant with everything required for submission. */
	public UUID completeDraft(TestApi.Session owner, String name, UUID cuisineId) {
		UUID id = create(owner, completeProfile(name, cuisineId));
		put(owner, "/api/v1/owner/restaurants/" + id + "/hours", weekly(1, "11:00", "22:00", 5, "17:00", "23:00"))
				.expectStatus().isOk();
		return id;
	}

	public UUID approved(TestApi.Session owner, TestApi.Session admin, String name, UUID cuisineId) {
		UUID id = completeDraft(owner, name, cuisineId);
		post(owner, "/api/v1/owner/restaurants/" + id + "/submit", null).expectStatus().isOk();
		post(admin, "/api/v1/admin/restaurants/" + id + "/approve", null).expectStatus().isOk();
		return id;
	}

	/** Adds weekly hours, submits and approves an existing restaurant whose profile is otherwise complete. */
	public void publish(TestApi.Session owner, TestApi.Session admin, UUID id) {
		put(owner, "/api/v1/owner/restaurants/" + id + "/hours", weekly(3, "11:00", "21:00")).expectStatus().isOk();
		post(owner, "/api/v1/owner/restaurants/" + id + "/submit", null).expectStatus().isOk();
		post(admin, "/api/v1/admin/restaurants/" + id + "/approve", null).expectStatus().isOk();
	}

	/** GET with URI template variables, so query values are encoded by the client. */
	public RestTestClient.ResponseSpec getWith(TestApi.Session session, String template, Object... vars) {
		RestTestClient.RequestHeadersSpec<?> spec = client.get().uri(template, vars);
		if (session != null) {
			spec = spec.header("Authorization", session.bearer());
		}
		return spec.exchange();
	}

	public String slug(UUID restaurantId) {
		return jdbc.queryForObject("SELECT slug FROM restaurants WHERE id = ?", String.class, restaurantId);
	}

	public String status(UUID restaurantId) {
		return jdbc.queryForObject("SELECT status FROM restaurants WHERE id = ?", String.class, restaurantId);
	}

	public long auditCount(UUID restaurantId) {
		Long n = jdbc.queryForObject("SELECT count(*) FROM audit_events WHERE restaurant_id = ?", Long.class, restaurantId);
		return n == null ? 0 : n;
	}

	// --- HTTP helpers ---

	public RestTestClient.ResponseSpec get(TestApi.Session session, String uri) {
		RestTestClient.RequestHeadersSpec<?> spec = client.get().uri(uri);
		if (session != null) {
			spec = spec.header("Authorization", session.bearer());
		}
		return spec.exchange();
	}

	public RestTestClient.ResponseSpec post(TestApi.Session session, String uri, Object body) {
		return send(client.post().uri(uri), session, body);
	}

	public RestTestClient.ResponseSpec put(TestApi.Session session, String uri, Object body) {
		return send(client.put().uri(uri), session, body);
	}

	public RestTestClient.ResponseSpec patch(TestApi.Session session, String uri, Object body) {
		return send(client.patch().uri(uri), session, body);
	}

	public RestTestClient.ResponseSpec delete(TestApi.Session session, String uri) {
		return client.delete().uri(uri).header("Authorization", session.bearer()).exchange();
	}

	public RestTestClient.ResponseSpec upload(TestApi.Session session, UUID restaurantId, byte[] bytes, String filename,
			MediaType declaredType, String altText) {
		MultiValueMap<String, Object> parts = new LinkedMultiValueMap<>();
		if (bytes != null) {
			HttpHeaders headers = new HttpHeaders();
			headers.setContentType(declaredType);
			parts.add("file", new HttpEntity<>(new ByteArrayResource(bytes) {
				@Override
				public String getFilename() {
					return filename;
				}
			}, headers));
		}
		if (altText != null) {
			parts.add("altText", altText);
		}
		return client.post().uri("/api/v1/owner/restaurants/" + restaurantId + "/images")
				.header("Authorization", session.bearer())
				.contentType(MediaType.MULTIPART_FORM_DATA).body(parts).exchange();
	}

	private static RestTestClient.ResponseSpec send(RestTestClient.RequestBodySpec spec, TestApi.Session session,
			Object body) {
		if (session != null) {
			spec.header("Authorization", session.bearer());
		}
		if (body != null) {
			return spec.contentType(MediaType.APPLICATION_JSON).body(body).exchange();
		}
		return spec.exchange();
	}

	public static void assertKeys(Map<?, ?> map, String... keys) {
		assertThat(new java.util.ArrayList<Object>(map.keySet())).as("JSON keys").containsExactlyInAnyOrder((Object[]) keys);
	}
}
