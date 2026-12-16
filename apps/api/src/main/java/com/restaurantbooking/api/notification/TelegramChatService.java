package com.restaurantbooking.api.notification;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.RestaurantAccess;

/** The owner's side of FR-035 (SPEC-011 §2.3, §3): list chats, issue a link code, remove a chat. */
@Service
public class TelegramChatService {

	static final Duration CODE_VALIDITY = Duration.ofMinutes(15);
	private static final SecureRandom RANDOM = new SecureRandom();

	private final RestaurantAccess access;
	private final NamedParameterJdbcTemplate jdbc;
	private final TelegramProperties properties;
	private final TelegramBot bot;
	private final AuditLog audit;
	private final Clock clock;

	TelegramChatService(RestaurantAccess access, NamedParameterJdbcTemplate jdbc, TelegramProperties properties,
			TelegramBot bot, AuditLog audit, Clock clock) {
		this.access = access;
		this.jdbc = jdbc;
		this.properties = properties;
		this.bot = bot;
		this.audit = audit;
		this.clock = clock;
	}

	public record ChatView(UUID id, String type, String title, Instant linkedAt, String lastResult,
			Instant lastResultAt, String lastError) {
	}

	/** {@code available} is false until the bot answered {@code getMe}. */
	public record TelegramView(boolean enabled, boolean available, String botUsername, List<ChatView> chats,
			int maxChats) {
	}

	public record LinkCode(String privateChatUrl, String groupChatUrl, Instant expiresAt) {
	}

	@Transactional(readOnly = true)
	public TelegramView view(Actor actor, UUID restaurantId) {
		access.requireOwned(restaurantId, actor);
		return new TelegramView(properties.enabled(), properties.enabled() && bot.username() != null,
				properties.enabled() ? bot.username() : null, chats(restaurantId), TelegramLinkService.MAX_CHATS);
	}

	@Transactional
	public LinkCode createCode(Actor actor, UUID restaurantId) {
		access.requireOwned(restaurantId, actor);
		String username = bot.username();
		if (!properties.enabled() || username == null) {
			throw new ApiException(ErrorCode.TELEGRAM_DISABLED, properties.enabled()
					? "Telegram is not reachable at the moment. Try again in a few minutes."
					: "Telegram alerts are not set up on this platform.");
		}
		if (count(restaurantId) >= TelegramLinkService.MAX_CHATS) {
			throw new ApiException(ErrorCode.TELEGRAM_CHAT_LIMIT,
					"At most " + TelegramLinkService.MAX_CHATS + " chats can receive this restaurant's alerts.");
		}
		byte[] bytes = new byte[16];
		RANDOM.nextBytes(bytes);
		String code = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes); // 22 characters
		Instant now = clock.instant();
		Instant expires = now.plus(CODE_VALIDITY);
		jdbc.update("""
				INSERT INTO telegram_link_codes (code_hash, restaurant_id, created_by_user_id, created_at, expires_at)
				VALUES (:hash, :restaurant, :user, :now, :expires)
				""", new MapSqlParameterSource()
				.addValue("hash", TelegramLinkService.hash(code))
				.addValue("restaurant", restaurantId)
				.addValue("user", actor.userId())
				.addValue("now", Timestamp.from(now))
				.addValue("expires", Timestamp.from(expires)));
		String bot = "https://t.me/" + username;
		return new LinkCode(bot + "?start=" + code, bot + "?startgroup=" + code, expires);
	}

	@Transactional
	public void remove(Actor actor, UUID restaurantId, UUID chatRowId) {
		access.requireOwned(restaurantId, actor);
		List<String> types = jdbc.queryForList("""
				DELETE FROM telegram_chats WHERE id = :id AND restaurant_id = :restaurant RETURNING chat_type
				""", new MapSqlParameterSource().addValue("id", chatRowId).addValue("restaurant", restaurantId),
				String.class);
		if (types.isEmpty()) {
			throw ApiException.notFound();
		}
		// Its pending and past alerts go with it (ON DELETE CASCADE; SPEC-011 §9.1 #10).
		audit.record(actor, AuditAction.TELEGRAM_CHAT_REMOVED, "TELEGRAM_CHAT", chatRowId, restaurantId,
				Map.of("chatType", types.getFirst()));
	}

	private int count(UUID restaurantId) {
		Integer count = jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE restaurant_id = :r",
				Map.of("r", restaurantId), Integer.class);
		return count == null ? 0 : count;
	}

	private List<ChatView> chats(UUID restaurantId) {
		return jdbc.query("""
				SELECT id, chat_type, title, linked_at, last_result, last_result_at, last_error
				FROM telegram_chats WHERE restaurant_id = :r ORDER BY linked_at, id
				""", Map.of("r", restaurantId), (rs, i) -> new ChatView(rs.getObject("id", UUID.class),
				rs.getString("chat_type"), rs.getString("title"), rs.getTimestamp("linked_at").toInstant(),
				rs.getString("last_result"),
				rs.getTimestamp("last_result_at") == null ? null : rs.getTimestamp("last_result_at").toInstant(),
				rs.getString("last_error")));
	}
}
