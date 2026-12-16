package com.restaurantbooking.api.notification;

import java.sql.Timestamp;
import java.time.Clock;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.notification.AlertMessages.Booking;

/**
 * Queues one alert per linked chat in the caller's transaction (SPEC-011 §2.4): if the reservation change rolls
 * back, so do its alerts (NFR-016). {@link NotificationSender} delivers them.
 */
public class TelegramNotifications implements NotificationPort {

	private final NamedParameterJdbcTemplate jdbc;
	private final Clock clock;
	private final String publicWebUrl;

	TelegramNotifications(NamedParameterJdbcTemplate jdbc, Clock clock, String publicWebUrl) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.publicWebUrl = publicWebUrl;
	}

	@Override
	@Transactional(propagation = Propagation.MANDATORY)
	public void reservationChanged(UUID reservationId, AlertEvent event) {
		var params = new MapSqlParameterSource("id", reservationId);
		List<Booking> bookings = jdbc.query("""
				SELECT r.restaurant_id, rs.name, r.starts_at, r.time_zone, r.party_size, r.reference, r.guest_name
				FROM reservations r JOIN restaurants rs ON rs.id = r.restaurant_id
				WHERE r.id = :id
				""", params, (rs, i) -> new Booking(rs.getObject("restaurant_id", UUID.class), rs.getString("name"),
				rs.getTimestamp("starts_at").toInstant(), rs.getString("time_zone"), rs.getInt("party_size"),
				rs.getString("reference").strip(), rs.getString("guest_name")));
		if (bookings.isEmpty()) {
			return;
		}
		Booking booking = bookings.getFirst();
		var chats = jdbc.queryForList("SELECT id, locale FROM telegram_chats WHERE restaurant_id = :restaurant",
				new MapSqlParameterSource("restaurant", booking.restaurantId()));
		Timestamp now = Timestamp.from(clock.instant());
		for (var chat : chats) {
			jdbc.update("""
					INSERT INTO notifications (id, restaurant_id, telegram_chat_id, reservation_id, event, text, status,
					                           attempts, next_attempt_at, created_at)
					VALUES (:id, :restaurant, :chat, :reservation, :event, :text, 'PENDING', 0, :now, :now)
					""", new MapSqlParameterSource()
					.addValue("id", UUID.randomUUID())
					.addValue("restaurant", booking.restaurantId())
					.addValue("chat", chat.get("id"))
					.addValue("reservation", reservationId)
					.addValue("event", event.name())
					.addValue("text", AlertMessages.alert((String) chat.get("locale"), event, booking, publicWebUrl))
					.addValue("now", now));
		}
	}
}
