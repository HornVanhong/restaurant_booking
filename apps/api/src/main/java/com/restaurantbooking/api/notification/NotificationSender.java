package com.restaurantbooking.api.notification;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.restaurantbooking.api.notification.TelegramClient.Failure;
import com.restaurantbooking.api.notification.TelegramClient.Result;

/**
 * Delivers queued alerts (SPEC-011 §2.6, NFR-016), on the scheduler's threads and never on a request thread. Claims a
 * batch with a lease, sends outside any transaction, then records each result in its own short transaction.
 */
@Component
public class NotificationSender {

	private static final Logger log = LoggerFactory.getLogger(NotificationSender.class);
	static final int BATCH = 20;

	private final TelegramProperties properties;
	private final TelegramClient client;
	private final NamedParameterJdbcTemplate jdbc;
	private final TransactionTemplate tx;
	private final Clock clock;

	NotificationSender(TelegramProperties properties, TelegramClient client, NamedParameterJdbcTemplate jdbc,
			PlatformTransactionManager txManager, Clock clock) {
		this.properties = properties;
		this.client = client;
		this.jdbc = jdbc;
		this.tx = new TransactionTemplate(txManager);
		this.clock = clock;
	}

	record Claimed(UUID id, UUID chatRowId, long chatId, String event, String text, int attempts) {
	}

	@Scheduled(fixedDelayString = "${app.telegram.send-interval:2s}")
	public void sendDue() {
		if (!properties.enabled()) {
			return;
		}
		for (Claimed claimed : claim()) {
			deliver(claimed);
		}
	}

	/** Due rows, plus rows whose sender lease ran out (a crash between sending and recording). */
	List<Claimed> claim() {
		Instant now = clock.instant();
		return tx.execute(s -> jdbc.query("""
				UPDATE notifications n SET status = 'SENDING', next_attempt_at = :lease
				FROM telegram_chats c
				WHERE c.id = n.telegram_chat_id
				  AND n.id IN (SELECT id FROM notifications
				               WHERE status IN ('PENDING', 'SENDING') AND next_attempt_at <= :now
				               ORDER BY next_attempt_at LIMIT :batch FOR UPDATE SKIP LOCKED)
				RETURNING n.id, n.telegram_chat_id, c.chat_id, n.event, n.text, n.attempts
				""", new MapSqlParameterSource()
				.addValue("now", Timestamp.from(now))
				.addValue("lease", Timestamp.from(now.plus(properties.lease())))
				.addValue("batch", BATCH),
				(rs, i) -> new Claimed(rs.getObject("id", UUID.class), rs.getObject("telegram_chat_id", UUID.class),
						rs.getLong("chat_id"), rs.getString("event"), rs.getString("text"), rs.getInt("attempts"))));
	}

	private void deliver(Claimed c) {
		Result result = client.sendMessage(c.chatId(), c.text());
		if (result instanceof Failure f && f.migrateToChatId() != null) {
			// The group became a supergroup with a new id; move the chat and try again at once (not a try).
			if (!moveChat(c.chatRowId(), f.migrateToChatId())) {
				fail(c, new Failure(true, f.status(), "the group moved to a chat that is already connected", null, null));
				return;
			}
			result = client.sendMessage(f.migrateToChatId(), c.text());
		}
		if (result instanceof Failure f) {
			fail(c, f);
		}
		else {
			succeed(c);
		}
	}

	private boolean moveChat(UUID chatRowId, long newChatId) {
		try {
			tx.executeWithoutResult(s -> jdbc.update("UPDATE telegram_chats SET chat_id = :new WHERE id = :id",
					new MapSqlParameterSource().addValue("new", newChatId).addValue("id", chatRowId)));
			return true;
		}
		catch (DuplicateKeyException ex) {
			return false;
		}
	}

	private void succeed(Claimed c) {
		Timestamp now = Timestamp.from(clock.instant());
		tx.executeWithoutResult(s -> {
			jdbc.update("""
					UPDATE notifications SET status = 'SENT', attempts = attempts + 1, sent_at = :now, last_error = NULL
					WHERE id = :id
					""", new MapSqlParameterSource().addValue("id", c.id()).addValue("now", now));
			chatResult(c.chatRowId(), "SENT", null, now);
		});
	}

	private void fail(Claimed c, Failure f) {
		int attempts = c.attempts() + 1;
		boolean last = f.permanent() || attempts >= properties.maxAttempts();
		Instant now = clock.instant();
		if (last) {
			tx.executeWithoutResult(s -> {
				jdbc.update("""
						UPDATE notifications SET status = 'FAILED', attempts = :attempts, last_error = :error
						WHERE id = :id
						""", new MapSqlParameterSource().addValue("id", c.id()).addValue("attempts", attempts)
						.addValue("error", f.reason()));
				chatResult(c.chatRowId(), "FAILED", f.reason(), Timestamp.from(now));
			});
			// Never the message text or the token (SPEC-011 §2.6, §7).
			log.warn("Telegram alert failed: notification={} chat={} event={} tries={} reason={}", c.id(),
					c.chatRowId(), c.event(), attempts, f.reason());
			return;
		}
		Duration wait = properties.retryDelays().get(attempts - 1);
		if (f.retryAfter() != null && f.retryAfter().compareTo(wait) > 0) {
			wait = f.retryAfter();
		}
		Instant next = now.plus(wait);
		tx.executeWithoutResult(s -> jdbc.update("""
				UPDATE notifications SET status = 'PENDING', attempts = :attempts, last_error = :error,
				                         next_attempt_at = :next
				WHERE id = :id
				""", new MapSqlParameterSource().addValue("id", c.id()).addValue("attempts", attempts)
				.addValue("error", f.reason()).addValue("next", Timestamp.from(next))));
	}

	private void chatResult(UUID chatRowId, String result, String error, Timestamp at) {
		jdbc.update("""
				UPDATE telegram_chats SET last_result = :result, last_result_at = :at, last_error = :error WHERE id = :id
				""", new MapSqlParameterSource().addValue("id", chatRowId).addValue("result", result)
				.addValue("error", error).addValue("at", at));
	}
}
