package com.restaurantbooking.api.retention;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

/** FR-031, FR-032, NFR-016 (TC-204..TC-206, TC-250). */
@IntegrationTest
class RetentionIT {

	@Autowired
	private RetentionJob job;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private static ZonedDateTime now() {
		return ZonedDateTime.now(ZoneOffset.UTC);
	}

	@Test // TC-204
	void guestDetailsGoTwelveMonthsAfterTheVisit() {
		var bookings = new Bookings(client, jdbc);
		var venue = bookings.venue(4, 4);
		TestApi.Session customer = bookings.fx().customer();
		UUID table = jdbc.queryForObject("SELECT id FROM dining_tables WHERE restaurant_id = ? LIMIT 1", UUID.class,
				venue.id());
		UUID old = bookings.seed(venue, table, customer, now().minusMonths(12).minusDays(2).toInstant(), 90, "COMPLETED");
		UUID recent = bookings.seed(venue, table, customer, now().minusMonths(12).plusDays(2).toInstant(), 90,
				"COMPLETED");
		jdbc.update("UPDATE reservations SET guest_phone = '+85512000222', notes = 'Birthday' WHERE id IN (?, ?)", old,
				recent);
		List<Object> statistics = jdbc.queryForList(
				"SELECT status || ':' || party_size || ':' || starts_at FROM reservations WHERE restaurant_id = ? ORDER BY 1",
				Object.class, venue.id());

		job.run();

		assertThat(jdbc.queryForMap("SELECT guest_name, guest_phone, notes FROM reservations WHERE id = ?", old))
				.containsEntry("guest_name", "Deleted guest").containsEntry("guest_phone", null)
				.containsEntry("notes", null);
		assertThat(jdbc.queryForMap("SELECT guest_name, guest_phone, notes FROM reservations WHERE id = ?", recent))
				.containsEntry("guest_name", "Seeded Guest").containsEntry("notes", "Birthday");
		assertThat(jdbc.queryForList(
				"SELECT status || ':' || party_size || ':' || starts_at FROM reservations WHERE restaurant_id = ? ORDER BY 1",
				Object.class, venue.id())).isEqualTo(statistics);
		assertThat(job.run()).isEqualTo(new RetentionJob.Result(0, 0, 0, 0));
	}

	private UUID event(ZonedDateTime at, UUID actor) {
		UUID id = UUID.randomUUID();
		jdbc.update("INSERT INTO audit_events (id, occurred_at, actor_user_id, actor_role, action, target_type, target_id) "
				+ "VALUES (?, CAST(? AS timestamptz), ?, 'ADMIN', 'CUISINE_CREATED', 'CUISINE', ?)", id,
				at.toOffsetDateTime().toString(), actor, UUID.randomUUID());
		return id;
	}

	private boolean exists(UUID event) {
		return jdbc.queryForObject("SELECT count(*) FROM audit_events WHERE id = ?", Integer.class, event) == 1;
	}

	@Test // TC-205, TC-206
	void auditEventsGoAfterTwoYearsAndNotBefore() {
		UUID actor = new Bookings(client, jdbc).fx().customer().userId();
		UUID old = event(now().minusYears(2).minusDays(2), actor);
		UUID recent = event(now().minusYears(2).plusDays(2), actor);

		assertThatThrownBy(() -> jdbc.update("DELETE FROM audit_events WHERE id = ?", recent))
				.isInstanceOf(DataAccessException.class).hasMessageContaining("append-only");
		for (UUID event : List.of(old, recent)) {
			assertThatThrownBy(() -> jdbc.update("UPDATE audit_events SET actor_role = 'X' WHERE id = ?", event))
					.isInstanceOf(DataAccessException.class).hasMessageContaining("append-only");
		}

		job.run();

		assertThat(exists(old)).isFalse();
		assertThat(exists(recent)).isTrue();
	}

	@Test // TC-250
	void alertRecordsGoAfterThirtyDaysAndLinkCodesADayAfterExpiry() {
		var bookings = new Bookings(client, jdbc);
		var venue = bookings.venue(4);
		TestApi.Session customer = bookings.fx().customer();
		UUID table = jdbc.queryForObject("SELECT id FROM dining_tables WHERE restaurant_id = ? LIMIT 1", UUID.class,
				venue.id());
		UUID reservation = bookings.seed(venue, table, customer, now().plusDays(3).toInstant(), 90, "CONFIRMED");
		UUID chat = UUID.randomUUID();
		jdbc.update("INSERT INTO telegram_chats (id, restaurant_id, chat_id, chat_type, locale, linked_by_user_id, "
				+ "linked_at) VALUES (?, ?, ?, 'private', 'en', ?, now())", chat, venue.id(),
				com.restaurantbooking.api.support.TelegramStub.newChatId(false), venue.owner().userId());
		UUID old = alert(venue.id(), chat, reservation, 31);
		UUID recent = alert(venue.id(), chat, reservation, 29);
		byte[] expired = code(venue, 2 * 24 + 1);
		byte[] fresh = code(venue, 12);

		RetentionJob.Result result = job.run();

		assertThat(result.notifications()).isGreaterThanOrEqualTo(1);
		assertThat(jdbc.queryForList("SELECT id FROM notifications WHERE restaurant_id = ?", UUID.class, venue.id()))
				.containsExactly(recent).doesNotContain(old);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_link_codes WHERE code_hash = ?", Integer.class,
				expired)).isZero();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_link_codes WHERE code_hash = ?", Integer.class,
				fresh)).isOne();
	}

	private UUID alert(UUID restaurant, UUID chat, UUID reservation, int daysOld) {
		UUID id = UUID.randomUUID();
		jdbc.update("INSERT INTO notifications (id, restaurant_id, telegram_chat_id, reservation_id, event, text, status, "
				+ "attempts, next_attempt_at, created_at) VALUES (?, ?, ?, ?, 'CREATED', 'x', 'SENT', 1, now(), "
				+ "now() - make_interval(days => ?))", id, restaurant, chat, reservation, daysOld);
		return id;
	}

	/** A link code that expired {@code hoursAgo} hours ago. */
	private byte[] code(Bookings.Venue venue, int hoursAgo) {
		byte[] hash = new byte[32];
		new java.security.SecureRandom().nextBytes(hash);
		jdbc.update("INSERT INTO telegram_link_codes (code_hash, restaurant_id, created_by_user_id, created_at, "
				+ "expires_at) VALUES (?, ?, ?, now() - make_interval(mins => ? * 60 + 15), "
				+ "now() - make_interval(hours => ?))", hash, venue.id(), venue.owner().userId(), hoursAgo, hoursAgo);
		return hash;
	}
}
