package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.retention.RetentionJob;
import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

/** Phone and walk-in bookings entered by the owner: FR-034, SPEC-010 (TC-221, TC-222, TC-224 to TC-231). */
@IntegrationTest
@SuppressWarnings("unchecked")
class OwnerBookingIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	private RetentionJob retention;

	private static Map<String, Object> body(String source, String startsAt, Object partySize) {
		Map<String, Object> body = new HashMap<>();
		body.put("source", source);
		body.put("guestName", "Sokha");
		body.put("guestPhone", "+85512345678");
		body.put("startsAt", startsAt);
		body.put("partySize", partySize);
		return body;
	}

	private RestTestClient.ResponseSpec enter(TestApi.Session owner, Venue v, Map<String, Object> body) {
		return new Restaurants(client, jdbc).post(owner, v.ownerBase() + "/reservations", body);
	}

	private RestTestClient.ResponseSpec enter(Venue v, Map<String, Object> body, String key) {
		return client.post().uri(v.ownerBase() + "/reservations").header("Authorization", v.owner().bearer())
				.header("Idempotency-Key", key).contentType(MediaType.APPLICATION_JSON).body(body).exchange();
	}

	private Map<String, Object> created(Venue v, Map<String, Object> body) {
		return enter(v.owner(), v, body).expectStatus().isCreated().returnResult(Map.class).getResponseBody();
	}

	private static String fieldsOf(RestTestClient.ResponseSpec response) {
		Map<String, Object> problem = response.expectStatus().isBadRequest().returnResult(Map.class).getResponseBody();
		return ((List<Map<String, Object>>) problem.get("errors")).stream().map(e -> (String) e.get("field")).sorted()
				.toList().toString();
	}

	/** A venue open from about two hours ago to about three hours ahead, so "now" is always inside its hours. */
	private static Venue openNow(Bookings bk, int... capacities) {
		LocalTime now = LocalTime.now(ZoneId.of(Bookings.PHNOM_PENH));
		String opens = now.minusHours(2).truncatedTo(ChronoUnit.HOURS).toString();
		String closes = now.plusHours(3).truncatedTo(ChronoUnit.HOURS).toString();
		Venue v = bk.venue(Bookings.PHNOM_PENH, opens, closes);
		for (int i = 0; i < capacities.length; i++) {
			bk.table(v, "T" + (i + 1), 1, capacities[i]);
		}
		return v;
	}

	@Test // TC-221
	void aPhoneBookingIsConfirmedOnTheSmallestFittingTableAndCountedEverywhere() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(2, 4, 6);
		LocalDate d = Bookings.date(v, 3);
		long confirmedBefore = confirmed(fx);

		Map<String, Object> body = body("PHONE", Bookings.at(v, d, "19:00"), 3);
		body.put("notes", "Window seat");
		Map<String, Object> r = created(v, body);

		assertThat(r).containsEntry("status", "CONFIRMED").containsEntry("source", "PHONE")
				.containsEntry("partySize", 3).containsEntry("localTime", "19:00").containsEntry("notes", "Window seat");
		assertThat((Map<String, Object>) r.get("table")).containsEntry("label", "T2");
		assertThat((Map<String, Object>) r.get("guest")).containsEntry("name", "Sokha")
				.containsEntry("phone", "+85512345678");
		UUID id = UUID.fromString((String) r.get("id"));
		Map<String, Object> row = jdbc.queryForMap(
				"SELECT customer_user_id, created_by_user_id, source FROM reservations WHERE id = ?", id);
		assertThat(row.get("customer_user_id")).isNull();
		assertThat(row.get("created_by_user_id")).isEqualTo(v.owner().userId());
		assertThat(row.get("source")).isEqualTo("PHONE");

		Map<String, Object> list = fx.get(v.owner(), v.ownerBase() + "/reservations?from=" + d + "&to=" + d)
				.expectStatus().isOk().returnResult(Map.class).getResponseBody();
		assertThat((List<Map<String, Object>>) list.get("items")).singleElement()
				.satisfies(item -> assertThat(item).containsEntry("id", id.toString()).containsEntry("source", "PHONE"));

		Map<String, Object> analytics = fx.get(v.owner(), v.ownerBase() + "/analytics?from=" + d + "&to=" + d)
				.expectStatus().isOk().returnResult(Map.class).getResponseBody();
		assertThat((Map<String, Object>) analytics.get("totals")).containsEntry("reservations", 1)
				.containsEntry("covers", 3);

		Map<String, Object> admin = fx.get(fx.admin(), "/api/v1/admin/reservations?from=" + d + "&to=" + d
				+ "&restaurantId=" + v.id()).expectStatus().isOk().returnResult(Map.class).getResponseBody();
		Map<String, Object> seen = ((List<Map<String, Object>>) admin.get("items")).getFirst();
		assertThat(seen).containsEntry("source", "PHONE").containsEntry("guestName", "Sokha");
		String rawAdmin = fx.get(fx.admin(), "/api/v1/admin/reservations?reference=" + r.get("reference"))
				.returnResult(String.class).getResponseBody();
		assertThat(rawAdmin).doesNotContain("+85512345678", "Window seat");

		assertThat(confirmed(fx)).isEqualTo(confirmedBefore + 1);
	}

	/** Confirmed reservations in the platform statistics (FR-024). */
	private static long confirmed(Restaurants fx) {
		Map<String, Object> byStatus = (Map<String, Object>) fx.get(fx.admin(), "/api/v1/admin/statistics")
				.expectStatus().isOk().returnResult(Map.class).getResponseBody().get("reservations");
		return byStatus.get("CONFIRMED") instanceof Number n ? n.longValue() : 0;
	}

	@Test // TC-222
	void anOwnerBookingBlocksTheTableForOnlineBookings() {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue(4);
		LocalDate d = Bookings.date(v, 3);
		assertThat(bk.availableTimes(v, d, 4)).contains("19:00");

		created(v, body("PHONE", Bookings.at(v, d, "19:00"), 4));

		assertThat(bk.availableTimes(v, d, 4)).doesNotContain("17:45", "18:00", "19:00", "20:15")
				.contains("17:30", "20:30");
		bk.book(bk.fx().customer(), v, Bookings.at(v, d, "19:00"), 4).expectStatus().isEqualTo(409).expectBody()
				.jsonPath("$.code").isEqualTo("SLOT_UNAVAILABLE");
		assertThat(bk.liveCount(v.id())).isEqualTo(1);
	}

	@Test // TC-224
	void onlyTheRestaurantsOwnerCanEnterBookings() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue(4);
		Venue other = bk.venue(4);
		Map<String, Object> body = body("PHONE", Bookings.at(v, Bookings.date(v, 3), "19:00"), 2);

		enter(other.owner(), v, body).expectStatus().isNotFound();
		enter(fx.customer(), v, body).expectStatus().isForbidden();
		enter(null, v, body).expectStatus().isUnauthorized();
		assertThat(bk.liveCount(v.id())).isZero();
	}

	@Test // TC-225
	void aChosenTableIsUsedOnlyIfItIsThisRestaurantsFreeFittingActiveTable() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = bk.venue();
		UUID small = bk.table(v, "Two", 1, 2);
		UUID four = bk.table(v, "Four", 2, 4);
		UUID closed = bk.table(v, "Patio", 1, 4);
		fx.patch(v.owner(), v.ownerBase() + "/tables/" + closed, Map.of("active", false)).expectStatus().isOk();
		Venue other = bk.venue(4);
		UUID foreign = jdbc.queryForObject("SELECT id FROM dining_tables WHERE restaurant_id = ?", UUID.class,
				other.id());
		String start = Bookings.at(v, Bookings.date(v, 3), "19:00");

		Map<String, Object> chosen = body("WALK_IN", start, 2);
		chosen.put("tableId", four.toString());
		Map<String, Object> r = created(v, chosen); // not the smaller free table "Two"
		assertThat((Map<String, Object>) r.get("table")).containsEntry("id", four.toString());
		enter(v.owner(), v, chosen).expectStatus().isEqualTo(409).expectBody().jsonPath("$.code")
				.isEqualTo("SLOT_UNAVAILABLE");

		for (Object[] bad : new Object[][] { { small, 4 }, { four, 1 }, { closed, 2 }, { foreign, 2 },
				{ "not-a-table", 2 } }) {
			Map<String, Object> b = body("WALK_IN", Bookings.at(v, Bookings.date(v, 4), "12:00"), bad[1]);
			b.put("tableId", bad[0].toString());
			assertThat(fieldsOf(enter(v.owner(), v, b))).isEqualTo("[tableId]");
		}
		assertThat(bk.liveCount(v.id())).isEqualTo(1);
	}

	@Test // TC-226 (integration part; the rules themselves: OwnerBookingRulesTest)
	void walkInsSkipLeadTimeAndSlotGridButKeepHoursHorizonAndPartyLimits() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue now = openNow(bk, 4, 4, 4);
		Instant minute = Instant.now().truncatedTo(ChronoUnit.MINUTES);

		created(now, body("WALK_IN", minute.toString(), 2)); // lead time is 60 minutes online
		created(now, body("WALK_IN", minute.plusSeconds(7 * 60).toString(), 2)); // off the 15-minute grid
		created(now, body("WALK_IN", minute.minusSeconds(20 * 60).toString(), 2)); // already seated
		assertThat(fieldsOf(enter(now.owner(), now, body("WALK_IN", minute.minusSeconds(31 * 60).toString(), 2))))
				.isEqualTo("[startsAt]");

		Venue v = bk.venue(4);
		LocalDate d = Bookings.date(v, 3);
		assertThat(fieldsOf(enter(v.owner(), v, body("PHONE", Bookings.at(v, d, "22:30"), 2))))
				.isEqualTo("[startsAt]");
		created(v, body("PHONE", Bookings.at(v, d, "21:45"), 2)); // the visit may run past closing
		fx.put(v.owner(), v.ownerBase() + "/hours/exceptions/" + d.plusDays(1), Map.of("closed", true)).expectStatus()
				.isOk();
		assertThat(fieldsOf(enter(v.owner(), v, body("PHONE", Bookings.at(v, d.plusDays(1), "12:00"), 2))))
				.isEqualTo("[startsAt]");
		assertThat(fieldsOf(enter(v.owner(), v, body("PHONE", Bookings.at(v, Bookings.date(v, 61), "12:00"), 2))))
				.isEqualTo("[startsAt]");
		assertThat(fieldsOf(enter(v.owner(), v, body("PHONE", Bookings.at(v, d, "12:00"), 21))))
				.isEqualTo("[partySize]");
	}

	@Test // TC-227
	void invalidFieldsAreAllReported() {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue(4);
		Map<String, Object> bad = new HashMap<>();
		bad.put("source", "ONLINE");
		bad.put("guestName", "  ");
		bad.put("guestPhone", "012-345-678");
		bad.put("startsAt", "2027-01-15T19:00:30+07:00");
		bad.put("partySize", "4");
		bad.put("notes", "x".repeat(501));
		assertThat(fieldsOf(enter(v.owner(), v, bad)))
				.isEqualTo("[guestName, guestPhone, notes, partySize, source, startsAt]");

		Map<String, Object> longName = body("PHONE", Bookings.at(v, Bookings.date(v, 3), "19:00"), 2);
		longName.put("guestName", "n".repeat(101));
		assertThat(fieldsOf(enter(v.owner(), v, longName))).isEqualTo("[guestName]");

		Map<String, Object> unknown = body("PHONE", Bookings.at(v, Bookings.date(v, 3), "19:00"), 2);
		unknown.put("customerUserId", UUID.randomUUID().toString());
		enter(v.owner(), v, unknown).expectStatus().isBadRequest();
		assertThat(bk.liveCount(v.id())).isZero();
	}

	@Test // TC-228
	void anIdempotencyKeyReturnsTheFirstBookingAndRefusesADifferentOne() {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue(4, 4);
		Map<String, Object> body = body("PHONE", Bookings.at(v, Bookings.date(v, 3), "19:00"), 2);
		String key = "owner-" + Restaurants.token();

		Map<String, Object> first = enter(v, body, key).expectStatus().isCreated().returnResult(Map.class)
				.getResponseBody();
		Map<String, Object> again = enter(v, body, key).expectStatus().isOk().returnResult(Map.class).getResponseBody();
		assertThat(again.get("id")).isEqualTo(first.get("id"));
		assertThat(bk.liveCount(v.id())).isEqualTo(1);

		body.put("partySize", 3);
		enter(v, body, key).expectStatus().isEqualTo(422).expectBody().jsonPath("$.code")
				.isEqualTo("IDEMPOTENCY_KEY_REUSED");
		assertThat(bk.liveCount(v.id())).isEqualTo(1);
	}

	@Test // TC-229
	void onlyAPublishedRestaurantTakesOwnerBookings() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		TestApi.Session owner = fx.owner();
		UUID draft = fx.completeDraft(owner, "Draft " + Restaurants.token(),
				fx.cuisine(fx.admin(), "Draft " + Restaurants.token()));
		Map<String, Object> body = body("PHONE", Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS)
				.toString(), 2);
		fx.post(owner, "/api/v1/owner/restaurants/" + draft + "/reservations", body).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("RESTAURANT_NOT_PUBLISHED");

		Venue v = bk.venue(4);
		fx.post(fx.admin(), "/api/v1/admin/restaurants/" + v.id() + "/suspend", Map.of("reason", "Inspection"))
				.expectStatus().isOk();
		enter(v.owner(), v, body("PHONE", Bookings.at(v, Bookings.date(v, 3), "19:00"), 2)).expectStatus()
				.isEqualTo(409).expectBody().jsonPath("$.code").isEqualTo("RESTAURANT_NOT_PUBLISHED");
		assertThat(bk.liveCount(v.id())).isZero();
	}

	@Test // TC-230
	void theBookingIsAuditedWithoutGuestDetails() {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue(4);
		Map<String, Object> body = body("PHONE", Bookings.at(v, Bookings.date(v, 3), "19:00"), 2);
		body.put("notes", "Allergic to peanuts");
		String id = (String) created(v, body).get("id");

		Map<String, Object> event = jdbc.queryForMap("SELECT action, actor_user_id, target_type, restaurant_id, "
				+ "details::text AS details FROM audit_events WHERE target_id = ?::uuid", id);
		assertThat(event).containsEntry("action", "RESERVATION_CREATED").containsEntry("target_type", "RESERVATION")
				.containsEntry("actor_user_id", v.owner().userId()).containsEntry("restaurant_id", v.id());
		assertThat((String) event.get("details")).contains("PHONE").doesNotContain("Sokha", "+85512345678",
				"peanuts");
	}

	@Test // TC-231
	void ownerBookingsFollowTheSameLifecycleAndRetention() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue v = openNow(bk, 4, 4);
		String later = (String) created(v, body("PHONE", Instant.now().plus(1, ChronoUnit.HOURS)
				.truncatedTo(ChronoUnit.MINUTES).toString(), 2)).get("id");
		fx.post(v.owner(), v.ownerBase() + "/reservations/" + later + "/cancel", Map.of("reason", "Guest called"))
				.expectStatus().isOk().expectBody().jsonPath("$.cancelledBy").isEqualTo("RESTAURANT");

		String seated = (String) created(v, body("WALK_IN", Instant.now().minus(10, ChronoUnit.MINUTES)
				.truncatedTo(ChronoUnit.MINUTES).toString(), 2)).get("id");
		fx.post(v.owner(), v.ownerBase() + "/reservations/" + seated + "/cancel", Map.of("reason", "Late"))
				.expectStatus().isEqualTo(409);
		fx.post(v.owner(), v.ownerBase() + "/reservations/" + seated + "/complete", null).expectStatus().isOk()
				.expectBody().jsonPath("$.status").isEqualTo("COMPLETED");

		// Twelve months and a day after the visit ended, guest details are removed (FR-031).
		Instant longAgo = Instant.now().minus(400, ChronoUnit.DAYS);
		jdbc.update("UPDATE reservations SET starts_at = ?, ends_at = ?, blocked_until = ? WHERE id = ?::uuid",
				Timestamp.from(longAgo), Timestamp.from(longAgo.plusSeconds(5400)),
				Timestamp.from(longAgo.plusSeconds(5400)), seated);
		retention.run();
		Map<String, Object> row = jdbc.queryForMap(
				"SELECT guest_name, guest_phone, notes, status, party_size FROM reservations WHERE id = ?::uuid", seated);
		assertThat(row).containsEntry("guest_name", "Deleted guest").containsEntry("guest_phone", null)
				.containsEntry("status", "COMPLETED").containsEntry("party_size", 2);
	}
}
