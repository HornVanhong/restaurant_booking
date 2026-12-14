package com.restaurantbooking.api.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
@SuppressWarnings("unchecked")
class AdminUsersIT {

	private static final String USERS = "/api/v1/admin/users";

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@LocalServerPort
	private int port;

	private AdminFixtures admin() {
		return new AdminFixtures(client, jdbc);
	}

	private static Map<String, Object> body(RestTestClient.ResponseSpec response) {
		return response.expectStatus().isOk().returnResult(Map.class).getResponseBody();
	}

	private static List<Map<String, Object>> items(Map<String, Object> page) {
		return (List<Map<String, Object>>) page.get("items");
	}

	private int audited(String action, UUID target) {
		return jdbc.queryForObject("SELECT count(*) FROM audit_events WHERE action = ? AND target_id = ?", Integer.class,
				action, target);
	}

	@Test // TC-150
	void listsAccountsWithSearchFiltersAndPaging() {
		Restaurants fx = admin().fx();
		TestApi.Session customer = fx.customer();
		TestApi.Session owner = fx.owner();
		String name = "Zed " + Restaurants.token();
		jdbc.update("UPDATE users SET display_name = ? WHERE id IN (?, ?)", name, customer.userId(), owner.userId());

		Map<String, Object> all = body(fx.getWith(fx.admin(), USERS + "?q={q}&size=1", name.toUpperCase()));
		assertThat(all).containsEntry("totalElements", 2).containsEntry("totalPages", 2);
		Restaurants.assertKeys(items(all).get(0), "id", "email", "displayName", "role", "status", "createdAt");
		assertThat(items(body(fx.getWith(fx.admin(), USERS + "?q={q}&role=CUSTOMER", name)))).extracting(u -> u.get("id"))
				.containsExactly(customer.userId().toString());
		assertThat(items(body(fx.get(fx.admin(), USERS + "?q=" + owner.email())))).hasSize(1);
		assertThat(items(body(fx.getWith(fx.admin(), USERS + "?q={q}&status=SUSPENDED", name)))).isEmpty();
		assertThat(items(body(fx.getWith(fx.admin(), USERS + "?q={q}", "%")))).as("a wildcard is plain text").isEmpty();
		fx.get(fx.admin(), USERS + "?role=BOSS").expectStatus().isBadRequest();
		fx.get(fx.admin(), USERS + "?password=x").expectStatus().isBadRequest();
	}

	@Test // TC-151
	void showsOneAccountWithItsRestaurantsOrUpcomingBookings() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Venue venue = bk.venue(4);
		TestApi.Session customer = fx.customer();
		bk.bookOk(customer, venue, Bookings.at(venue, Bookings.date(venue, 3), "12:00"), 2);

		Map<String, Object> booker = body(fx.get(fx.admin(), USERS + "/" + customer.userId()));
		Restaurants.assertKeys(booker, "id", "email", "displayName", "role", "status", "createdAt", "phone",
				"preferredLocale", "restaurants", "upcomingReservations");
		assertThat(booker).containsEntry("upcomingReservations", 1).containsEntry("preferredLocale", "en")
				.containsEntry("restaurants", List.of());

		Map<String, Object> owner = body(fx.get(fx.admin(), USERS + "/" + venue.owner().userId()));
		assertThat((List<Map<String, Object>>) owner.get("restaurants")).singleElement()
				.satisfies(r -> assertThat(r).containsEntry("id", venue.id().toString()).containsEntry("status", "APPROVED"));
		fx.get(fx.admin(), USERS + "/" + UUID.randomUUID()).expectStatus().isNotFound();
	}

	@Test // TC-152
	void suspendingEndsSessionsAndReactivatingRestoresSignIn() {
		Restaurants fx = admin().fx();
		TestApi.Session customer = fx.customer();
		String path = USERS + "/" + customer.userId();

		Map<String, Object> suspended = body(fx.post(fx.admin(), path + "/suspend", Map.of("reason", " Abuse ")));

		assertThat(suspended).containsEntry("status", "SUSPENDED");
		fx.api().refresh(customer.refreshToken()).expectStatus().isUnauthorized();
		login(customer.email()).expectStatus().isForbidden().expectBody().jsonPath("$.code").isEqualTo("ACCOUNT_SUSPENDED");
		assertThat(jdbc.queryForObject("SELECT details->>'reason' FROM audit_events WHERE action = 'USER_SUSPENDED' "
				+ "AND target_id = ?", String.class, customer.userId())).isEqualTo("Abuse");

		assertThat(body(fx.post(fx.admin(), path + "/reactivate", null))).containsEntry("status", "ACTIVE");
		login(customer.email()).expectStatus().isOk();
		fx.api().refresh(customer.refreshToken()).expectStatus().isUnauthorized(); // the old session stays ended
		assertThat(audited("USER_REACTIVATED", customer.userId())).isOne();
	}

	@Test // TC-153
	void refusesInvalidSuspensions() {
		Restaurants fx = admin().fx();
		TestApi.Session me = fx.admin();
		TestApi.Session customer = fx.customer();
		String path = USERS + "/" + customer.userId();

		fx.post(me, USERS + "/" + me.userId() + "/suspend", Map.of("reason", "oops")).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("INVALID_STATUS_TRANSITION");
		fx.post(me, path + "/suspend", Map.of("reason", "  ")).expectStatus().isBadRequest();
		fx.post(me, path + "/suspend", Map.of("reason", "x".repeat(501))).expectStatus().isBadRequest();
		fx.post(me, path + "/reactivate", null).expectStatus().isEqualTo(409);
		fx.post(me, path + "/suspend", Map.of("reason", "first")).expectStatus().isOk();
		fx.post(me, path + "/suspend", Map.of("reason", "second")).expectStatus().isEqualTo(409);
		assertThat(audited("USER_SUSPENDED", customer.userId())).isOne();
		fx.post(me, USERS + "/" + UUID.randomUUID() + "/suspend", Map.of("reason", "x")).expectStatus().isNotFound();
	}

	@Test // TC-153
	void twoAdministratorsSuspendingEachOtherLeaveOneActive() throws Exception {
		AdminFixtures admin = admin();
		TestApi.Session first = admin.newAdmin();
		TestApi.Session second = admin.newAdmin();

		List<Bookings.Result> results = Bookings.concurrently(port, List.of(suspendCall(first, second),
				suspendCall(second, first)));

		assertThat(results).filteredOn(r -> r.status() == 200).hasSize(1);
		assertThat(results).filteredOn(r -> r.status() == 403 || r.status() == 409).hasSize(1);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE id IN (?, ?) AND status = 'ACTIVE'", Integer.class,
				first.userId(), second.userId())).isOne();
	}

	@Test // TC-154
	void aSuspendedAdministratorIsRefusedAtOnce() {
		AdminFixtures admin = admin();
		Restaurants fx = admin.fx();
		TestApi.Session other = admin.newAdmin();
		fx.get(other, USERS).expectStatus().isOk();
		fx.post(fx.admin(), USERS + "/" + other.userId() + "/suspend", Map.of("reason", "left")).expectStatus().isOk();

		for (String path : List.of(USERS, "/api/v1/admin/restaurants", "/api/v1/admin/audit-events",
				"/api/v1/admin/statistics", "/api/v1/admin/reservations", "/api/v1/admin/cuisines")) {
			fx.get(other, path).expectStatus().isForbidden().expectBody().jsonPath("$.code").isEqualTo("ACCOUNT_SUSPENDED");
		}
		fx.post(other, "/api/v1/admin/cuisines", Map.of("nameEn", "Nope " + Restaurants.token(), "nameKm", "ទេ"))
				.expectStatus().isForbidden();
	}

	@Test // TC-155
	void createsAnAdministratorWhoChoosesTheirOwnPassword() {
		AdminFixtures admin = admin();
		Restaurants fx = admin.fx();
		String email = TestApi.uniqueEmail();

		Map<?, ?> created = admin.createAdmin("  " + email.toUpperCase() + " ");

		Map<String, Object> user = (Map<String, Object>) created.get("user");
		assertThat(user).containsEntry("email", email).containsEntry("role", "ADMIN").containsEntry("status", "ACTIVE");
		assertThat(audited("ADMIN_CREATED", UUID.fromString((String) user.get("id")))).isOne();
		admin.reset((String) created.get("resetToken"), AdminFixtures.NEW_PASSWORD, AdminFixtures.address()).expectStatus()
				.isNoContent();
		TestApi.Session session = fx.api().login(email, AdminFixtures.NEW_PASSWORD);
		assertThat(session.role()).isEqualTo("ADMIN");
		fx.get(session, USERS).expectStatus().isOk();

		fx.post(fx.admin(), USERS, Map.of("email", email, "displayName", "Again")).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("EMAIL_ALREADY_REGISTERED");
		fx.post(fx.admin(), USERS, Map.of("email", "not-an-email", "displayName", " ")).expectStatus().isBadRequest();
		fx.post(fx.admin(), USERS, Map.of("email", TestApi.uniqueEmail(), "displayName", "X", "role", "CUSTOMER"))
				.expectStatus().isBadRequest();
	}

	private RestTestClient.ResponseSpec login(String email) {
		return client.post().uri("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("email", email, "password", TestApi.PASSWORD)).exchange();
	}

	private static Bookings.Call suspendCall(TestApi.Session actor, TestApi.Session target) {
		return new Bookings.Call("POST", USERS + "/" + target.userId() + "/suspend", actor.bearer(),
				"{\"reason\":\"race\"}", null);
	}
}
