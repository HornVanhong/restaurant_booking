package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Call;
import com.restaurantbooking.api.support.Bookings.Result;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class ConcurrentTransitionIT {

	@LocalServerPort
	private int port;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-099
	void concurrentConflictingTransitionsHaveOneWinner() throws Exception {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue();
		UUID table = bk.table(v, "T", 1, 4);
		bk.table(v, "U", 1, 4);
		TestApi.Session c = bk.fx().customer();
		String owner = v.owner().bearer();
		String base = v.ownerBase() + "/reservations/";

		UUID started = bk.seed(v, table, c, Instant.now().minus(30, ChronoUnit.MINUTES), 90, "CONFIRMED");
		List<Result> finals = Bookings.concurrently(port, List.of(
				new Call("POST", base + started + "/complete", owner, null, null),
				new Call("POST", base + started + "/no-show", owner, null, null)));
		assertThat(finals).extracting(Result::status).containsExactlyInAnyOrder(200, 409);
		String winner = finals.get(0).status() == 200 ? "COMPLETED" : "NO_SHOW";
		assertThat(bk.status(started)).isEqualTo(winner);

		UUID future = bk.bookOk(c, v, Bookings.at(v, Bookings.date(v, 3), "18:00"), 2);
		List<Result> cancels = Bookings.concurrently(port, List.of(
				new Call("POST", "/api/v1/me/reservations/" + future + "/cancel", c.bearer(), "{}", null),
				new Call("POST", base + future + "/cancel", owner, "{\"reason\":\"Closed\"}", null)));
		assertThat(cancels).extracting(Result::status).containsExactly(200, 200);
		Map<String, Object> row = jdbc.queryForMap("SELECT status, cancelled_by FROM reservations WHERE id = ?", future);
		assertThat(row.get("status")).isEqualTo("CANCELLED");
		assertThat(row.get("cancelled_by")).isIn("CUSTOMER", "RESTAURANT");
		assertThat(cancels).allSatisfy(r -> assertThat(r.body()).contains("\"cancelledBy\":\"" + row.get("cancelled_by")));
		int audited = jdbc.queryForObject("SELECT count(*) FROM audit_events WHERE target_id = ? "
				+ "AND action = 'RESERVATION_CANCELLED'", Integer.class, future);
		assertThat(audited).isEqualTo("RESTAURANT".equals(row.get("cancelled_by")) ? 1 : 0);
	}
}
