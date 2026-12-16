package com.restaurantbooking.api.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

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

@IntegrationTest
class ConcurrentBookingIT {

	@LocalServerPort
	private int port;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-080
	void simultaneousRequestsForTheLastTableHaveExactlyOneWinner() throws Exception {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue(4);
		String start = Bookings.at(v, Bookings.date(v, 3), "18:00");
		List<Call> calls = new ArrayList<>();
		for (int i = 0; i < 8; i++) {
			calls.add(Bookings.bookCall(bk.fx().customer(), v, start, 2, null));
		}
		List<Result> results = Bookings.concurrently(port, calls);
		assertThat(results).filteredOn(r -> r.status() == 201).hasSize(1);
		assertThat(results).filteredOn(r -> r.status() != 201)
				.allSatisfy(r -> assertThat(r.status()).isEqualTo(409))
				.allSatisfy(r -> assertThat(r.body()).contains("SLOT_UNAVAILABLE"));
		assertThat(bk.liveCount(v.id())).isEqualTo(1);
	}

	@Test // TC-081
	void concurrentBookingsAcrossTablesAndOverlappingStartsNeverOverbook() throws Exception {
		Bookings bk = new Bookings(client, jdbc);
		Venue two = bk.venue(2, 4);
		String start = Bookings.at(two, Bookings.date(two, 3), "18:00");
		List<Call> calls = new ArrayList<>();
		for (int i = 0; i < 6; i++) {
			calls.add(Bookings.bookCall(bk.fx().customer(), two, start, 2, null));
		}
		List<Result> results = Bookings.concurrently(port, calls);
		assertThat(results).filteredOn(r -> r.status() == 201).hasSize(2);
		assertThat(results).filteredOn(r -> r.status() != 201).allSatisfy(r -> assertThat(r.status()).isEqualTo(409));
		assertThat(jdbc.queryForObject("SELECT count(DISTINCT table_id) FROM reservations WHERE restaurant_id = ? "
				+ "AND status <> 'CANCELLED'", Integer.class, two.id())).isEqualTo(2);

		Venue one = bk.venue(4);
		var date = Bookings.date(one, 3);
		List<Result> overlapping = Bookings.concurrently(port,
				List.of(Bookings.bookCall(bk.fx().customer(), one, Bookings.at(one, date, "18:00"), 2, null),
						Bookings.bookCall(bk.fx().customer(), one, Bookings.at(one, date, "18:30"), 2, null)));
		assertThat(overlapping).extracting(Result::status).containsExactlyInAnyOrder(201, 409);
		assertThat(bk.liveCount(one.id())).isEqualTo(1);

		assertThat(jdbc.queryForObject("""
				SELECT count(*) FROM reservations a JOIN reservations b ON a.table_id = b.table_id AND a.id < b.id
				WHERE a.status <> 'CANCELLED' AND b.status <> 'CANCELLED'
				  AND tstzrange(a.starts_at, a.blocked_until) && tstzrange(b.starts_at, b.blocked_until)
				""", Integer.class)).isZero();
	}

	@Test // TC-223: an owner booking (FR-034) and online bookings race for the last table, five rounds
	void ownerAndOnlineBookingsRacingForTheLastTableHaveExactlyOneWinner() throws Exception {
		Bookings bk = new Bookings(client, jdbc);
		for (int round = 0; round < 5; round++) {
			Venue v = bk.venue(4);
			String start = Bookings.at(v, Bookings.date(v, 3), "18:00");
			List<Call> calls = new ArrayList<>();
			for (int i = 0; i < 3; i++) {
				calls.add(Bookings.bookCall(bk.fx().customer(), v, start, 2, null));
				calls.add(new Call("POST", v.ownerBase() + "/reservations", v.owner().bearer(),
						"{\"source\":\"PHONE\",\"guestName\":\"Caller " + i + "\",\"startsAt\":\"" + start
								+ "\",\"partySize\":2}", null));
			}
			List<Result> results = Bookings.concurrently(port, calls);
			assertThat(results).filteredOn(r -> r.status() == 201).hasSize(1);
			assertThat(results).filteredOn(r -> r.status() != 201)
					.allSatisfy(r -> assertThat(r.status()).isEqualTo(409))
					.allSatisfy(r -> assertThat(r.body()).contains("SLOT_UNAVAILABLE"));
			assertThat(bk.liveCount(v.id())).isEqualTo(1);
		}
	}
}
