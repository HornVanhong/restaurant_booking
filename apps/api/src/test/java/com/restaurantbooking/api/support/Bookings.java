package com.restaurantbooking.api.support;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.booking.domain.ReservationReference;

/**
 * Fixtures for SPEC-003 tests: bookable restaurants with tables and settings, bookings through the API, reservations
 * seeded with SQL (for times the API will not accept, such as already started), and concurrent HTTP requests.
 */
public final class Bookings {

	public static final String PHNOM_PENH = "Asia/Phnom_Penh";

	/** Per database, like the administrator session. */
	private static final Map<Object, UUID> CUISINES = new java.util.concurrent.ConcurrentHashMap<>();

	private final Restaurants fx;
	private final JdbcTemplate jdbc;

	public Bookings(RestTestClient client, JdbcTemplate jdbc) {
		this.fx = new Restaurants(client, jdbc);
		this.jdbc = jdbc;
	}

	public Restaurants fx() {
		return fx;
	}

	public JdbcTemplate jdbc() {
		return jdbc;
	}

	public record Venue(UUID id, String slug, String zone, TestApi.Session owner) {

		public String ownerBase() {
			return "/api/v1/owner/restaurants/" + id;
		}

		public ZoneId zoneId() {
			return ZoneId.of(zone);
		}
	}

	private synchronized UUID cuisine() {
		synchronized (Bookings.class) {
			return CUISINES.computeIfAbsent(jdbc.getDataSource(),
					k -> fx.cuisine(fx.admin(), "Booking " + Restaurants.token()));
		}
	}

	/** An approved restaurant in {@code zone}, open {@code opens}–{@code closes} every day, without tables. */
	public Venue venue(String zone, String opens, String closes) {
		return venueNamed("Venue " + Restaurants.token(), zone, opens, closes);
	}

	public Venue venueNamed(String name, String zone, String opens, String closes) {
		TestApi.Session owner = fx.owner();
		Map<String, Object> profile = Restaurants.completeProfile(name, cuisine());
		profile.put("timeZone", zone);
		UUID id = fx.create(owner, profile);
		List<Object> week = new ArrayList<>();
		for (int day = 1; day <= 7; day++) {
			week.add(day);
			week.add(opens);
			week.add(closes);
		}
		fx.put(owner, "/api/v1/owner/restaurants/" + id + "/hours", Restaurants.weekly(week.toArray())).expectStatus()
				.isOk();
		fx.post(owner, "/api/v1/owner/restaurants/" + id + "/submit", null).expectStatus().isOk();
		fx.post(fx.admin(), "/api/v1/admin/restaurants/" + id + "/approve", null).expectStatus().isOk();
		return new Venue(id, fx.slug(id), zone, owner);
	}

	/** Phnom Penh, open 10:00–22:00 daily, with one table per given capacity (labels T1, T2, …). */
	public Venue venue(int... capacities) {
		Venue venue = venue(PHNOM_PENH, "10:00", "22:00");
		for (int i = 0; i < capacities.length; i++) {
			table(venue, "T" + (i + 1), 1, capacities[i]);
		}
		return venue;
	}

	public UUID table(Venue venue, String label, int minCapacity, int capacity) {
		Map<?, ?> body = fx.post(venue.owner(), venue.ownerBase() + "/tables",
				Map.of("label", label, "minCapacity", minCapacity, "capacity", capacity)).expectStatus().isCreated()
				.returnResult(Map.class).getResponseBody();
		return UUID.fromString((String) body.get("id"));
	}

	public static Map<String, Object> defaultSettings() {
		Map<String, Object> s = new HashMap<>();
		s.put("slotIntervalMinutes", 15);
		s.put("durationMinutes", 90);
		s.put("bufferMinutes", 0);
		s.put("horizonDays", 60);
		s.put("minLeadMinutes", 60);
		s.put("partySizeMin", 1);
		s.put("partySizeMax", 20);
		s.put("customerCancelCutoffMinutes", 120);
		return s;
	}

	public void settings(Venue venue, Map<String, Object> overrides) {
		Map<String, Object> body = defaultSettings();
		body.putAll(overrides);
		fx.put(venue.owner(), venue.ownerBase() + "/booking-settings", body).expectStatus().isOk();
	}

	public static LocalDate date(Venue venue, int daysAhead) {
		return LocalDate.now(venue.zoneId()).plusDays(daysAhead);
	}

	/** The instant of a local date and time in the venue's zone, as the API's ISO string. */
	public static String at(Venue venue, LocalDate date, String time) {
		return date.atTime(LocalTime.parse(time)).atZone(venue.zoneId()).toInstant().toString();
	}

	public RestTestClient.ResponseSpec book(TestApi.Session customer, Venue venue, String startsAt, int partySize) {
		return fx.post(customer, "/api/v1/restaurants/" + venue.slug() + "/reservations",
				Map.of("startsAt", startsAt, "partySize", partySize));
	}

	public UUID bookOk(TestApi.Session customer, Venue venue, String startsAt, int partySize) {
		Map<?, ?> body = book(customer, venue, startsAt, partySize).expectStatus().isCreated().returnResult(Map.class)
				.getResponseBody();
		return UUID.fromString((String) body.get("id"));
	}

	@SuppressWarnings("unchecked")
	public List<String> availableTimes(Venue venue, LocalDate date, int partySize) {
		Map<?, ?> body = fx.get(null, "/api/v1/restaurants/" + venue.slug() + "/availability?date=" + date
				+ "&partySize=" + partySize).expectStatus().isOk().returnResult(Map.class).getResponseBody();
		return ((List<Map<String, Object>>) body.get("slots")).stream().map(s -> (String) s.get("time")).toList();
	}

	/** Inserts a reservation directly (bypassing lead time and hours), e.g. one that has already started. */
	public UUID seed(Venue venue, UUID tableId, TestApi.Session customer, Instant start, int minutes, String status) {
		UUID id = UUID.randomUUID();
		Instant end = start.plusSeconds(minutes * 60L);
		jdbc.update("""
				INSERT INTO reservations (id, reference, restaurant_id, table_id, customer_user_id, party_size, starts_at,
				                          ends_at, blocked_until, time_zone, status, guest_name, guest_phone, notes,
				                          cancelled_by, version, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, 2, ?, ?, ?, ?, ?, 'Seeded Guest', NULL, NULL, ?, 0, now(), now())
				""", id, ReservationReference.next(), venue.id(), tableId, customer.userId(), Timestamp.from(start),
				Timestamp.from(end), Timestamp.from(end), venue.zone(), status,
				"CANCELLED".equals(status) ? "CUSTOMER" : null);
		return id;
	}

	public String status(UUID reservationId) {
		return jdbc.queryForObject("SELECT status FROM reservations WHERE id = ?", String.class, reservationId);
	}

	public int liveCount(UUID restaurantId) {
		Integer n = jdbc.queryForObject(
				"SELECT count(*) FROM reservations WHERE restaurant_id = ? AND status <> 'CANCELLED'", Integer.class,
				restaurantId);
		return n == null ? 0 : n;
	}

	// --- concurrent HTTP ---

	public record Call(String method, String path, String bearer, String json, String idempotencyKey) {
	}

	public record Result(int status, String body) {
	}

	/** Sends all calls at the same moment (one thread each) and returns the responses in call order. */
	public static List<Result> concurrently(int port, List<Call> calls) throws Exception {
		HttpClient http = HttpClient.newHttpClient();
		CountDownLatch start = new CountDownLatch(1);
		List<Future<Result>> futures = new ArrayList<>();
		try (ExecutorService pool = Executors.newFixedThreadPool(calls.size())) {
			for (Call call : calls) {
				HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + call.path()))
						.header("Authorization", call.bearer()).header("Content-Type", "application/json")
						.method(call.method(), call.json() == null ? HttpRequest.BodyPublishers.noBody()
								: HttpRequest.BodyPublishers.ofString(call.json()));
				if (call.idempotencyKey() != null) {
					builder.header("Idempotency-Key", call.idempotencyKey());
				}
				HttpRequest request = builder.build();
				futures.add(pool.submit(() -> {
					start.await();
					HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
					return new Result(response.statusCode(), response.body());
				}));
			}
			start.countDown();
			List<Result> results = new ArrayList<>();
			for (Future<Result> f : futures) {
				results.add(f.get());
			}
			return results;
		}
	}

	public static Call bookCall(TestApi.Session customer, Venue venue, String startsAt, int partySize, String key) {
		return new Call("POST", "/api/v1/restaurants/" + venue.slug() + "/reservations", customer.bearer(),
				"{\"startsAt\":\"" + startsAt + "\",\"partySize\":" + partySize + "}", key);
	}
}
