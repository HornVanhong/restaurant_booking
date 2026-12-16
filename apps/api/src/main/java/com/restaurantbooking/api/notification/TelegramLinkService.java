package com.restaurantbooking.api.notification;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.notification.TelegramClient.Update;

/**
 * Completes a chat link from inside Telegram (FR-035; SPEC-011 §2.3 step 4). Each update is handled in one
 * transaction that also advances the saved offset, so a restart never handles it twice.
 */
@Service
public class TelegramLinkService {

	static final int MAX_CHATS = 3;
	private static final Pattern START = Pattern.compile("^/start(?:@([A-Za-z0-9_]{1,64}))?\\s+([A-Za-z0-9_-]{22})\\s*$");
	/** Any command and the bot it names (SPEC-013 §2.6); a code-shaped {@code /start} matches {@link #START} first. */
	private static final Pattern COMMAND = Pattern.compile("^/([A-Za-z0-9_]+)(?:@([A-Za-z0-9_]{1,64}))?(?:\\s.*)?$",
			Pattern.DOTALL);
	private static final Set<String> CHAT_TYPES = Set.of("private", "group", "supergroup");

	private final NamedParameterJdbcTemplate jdbc;
	private final AuditLog audit;
	private final Clock clock;
	private final TelegramBot bot;
	private final String publicWebUrl;

	TelegramLinkService(NamedParameterJdbcTemplate jdbc, AuditLog audit, Clock clock, TelegramBot bot,
			TelegramConfig.PublicWebUrl publicWebUrl) {
		this.jdbc = jdbc;
		this.audit = audit;
		this.clock = clock;
		this.bot = bot;
		this.publicWebUrl = publicWebUrl.value();
	}

	/**
	 * What the bot says back, after the transaction commits. Linking replies are plain text without markup; the greeting
	 * and menu answers may be HTML, carry a {@code reply_markup} and, for the greeting on an {@code https} site, a
	 * picture ({@code photoUrl}; null for none).
	 */
	public record Reply(long chatId, String text, Map<String, Object> markup, String photoUrl, boolean html) {

		Reply(long chatId, String text) {
			this(chatId, text, null, null, false);
		}
	}

	@Transactional(readOnly = true)
	public long offset() {
		return jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state WHERE id = 1", Map.of(), Long.class);
	}

	/** Moves past an update without handling it (used when handling it failed). */
	@Transactional
	public void skip(long updateId) {
		saveOffset(updateId);
	}

	/** Returns the reply to send, or null when the update is not for us; nothing else from Telegram is stored. */
	@Transactional
	public Reply handle(Update update) {
		saveOffset(update.updateId());
		if (update.text() == null || !CHAT_TYPES.contains(update.chatType())) {
			return null;
		}
		String text = update.text().strip();
		Matcher m = START.matcher(text);
		if (!m.matches()) {
			return "private".equals(update.chatType()) ? privateChat(update, text) : null;
		}
		if (m.group(1) != null && !m.group(1).equalsIgnoreCase(bot.username())) {
			return null;
		}
		Instant now = clock.instant();
		List<Map<String, Object>> codes = jdbc.queryForList("""
				SELECT c.restaurant_id, c.created_by_user_id, c.expires_at, c.used_at, u.preferred_locale, u.role,
				       r.name
				FROM telegram_link_codes c
				JOIN users u ON u.id = c.created_by_user_id
				JOIN restaurants r ON r.id = c.restaurant_id
				WHERE c.code_hash = :hash
				  AND u.status = 'ACTIVE'
				  AND EXISTS (SELECT 1 FROM restaurant_memberships ms
				              WHERE ms.restaurant_id = c.restaurant_id AND ms.user_id = c.created_by_user_id)
				FOR UPDATE OF c
				""", new MapSqlParameterSource("hash", hash(m.group(2))));
		if (codes.isEmpty() || codes.getFirst().get("used_at") != null
				|| !((Timestamp) codes.getFirst().get("expires_at")).toInstant().isAfter(now)) {
			return new Reply(update.chatId(), AlertMessages.invalidCode());
		}
		var code = codes.getFirst();
		UUID restaurantId = (UUID) code.get("restaurant_id");
		UUID userId = (UUID) code.get("created_by_user_id");
		String locale = (String) code.get("preferred_locale");
		String restaurant = (String) code.get("name");
		var params = new MapSqlParameterSource().addValue("restaurant", restaurantId)
				.addValue("chat", update.chatId()).addValue("hash", hash(m.group(2))).addValue("now", Timestamp.from(now));
		// Serialises links to one restaurant, so the limit holds.
		jdbc.queryForList("SELECT id FROM restaurants WHERE id = :restaurant FOR UPDATE", params);
		boolean linked = !jdbc.queryForList(
				"SELECT id FROM telegram_chats WHERE restaurant_id = :restaurant AND chat_id = :chat", params).isEmpty();
		if (linked) {
			jdbc.update("UPDATE telegram_link_codes SET used_at = :now WHERE code_hash = :hash", params);
			return new Reply(update.chatId(), AlertMessages.alreadyLinked(locale, restaurant));
		}
		Integer count = jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE restaurant_id = :restaurant",
				params, Integer.class);
		if (count != null && count >= MAX_CHATS) {
			return new Reply(update.chatId(), AlertMessages.limitReached(locale, restaurant, MAX_CHATS));
		}
		UUID id = UUID.randomUUID();
		String title = "private".equals(update.chatType()) || update.chatTitle() == null ? null
				: update.chatTitle().length() > 255 ? update.chatTitle().substring(0, 255) : update.chatTitle();
		jdbc.update("""
				INSERT INTO telegram_chats (id, restaurant_id, chat_id, chat_type, title, locale, linked_by_user_id,
				                            linked_at)
				VALUES (:id, :restaurant, :chat, :type, :title, :locale, :user, :now)
				""", params.addValue("id", id).addValue("type", update.chatType()).addValue("title", title)
				.addValue("locale", locale).addValue("user", userId));
		jdbc.update("UPDATE telegram_link_codes SET used_at = :now WHERE code_hash = :hash", params);
		audit.record(new Actor(userId, (String) code.get("role")), AuditAction.TELEGRAM_CHAT_LINKED, "TELEGRAM_CHAT",
				id, restaurantId, Map.of("chatType", update.chatType()));
		return new Reply(update.chatId(), AlertMessages.linked(locale, restaurant));
	}

	/**
	 * FR-037, FR-038: everything without a code in a private chat (SPEC-013 §2.6). Groups never get here. Nothing about
	 * the person is stored; the language comes from the label tapped or from Telegram.
	 */
	private Reply privateChat(Update update, String text) {
		long chat = update.chatId();
		String lang = Greeting.language(update.languageCode());
		Matcher c = COMMAND.matcher(text);
		if (c.matches()) {
			if (c.group(2) != null && !c.group(2).equalsIgnoreCase(bot.username())) {
				return null;
			}
			if (c.group(1).equals("start")) {
				Greeting greeting = Greeting.of(publicWebUrl, update.languageCode());
				return new Reply(chat, greeting.html(), greeting.markup(), greeting.photoUrl(), true);
			}
			if (c.group(1).equals("help")) {
				return reply(chat, BotMenu.answer(new BotMenu.Tap(BotMenu.Action.HELP, lang), publicWebUrl, List.of()));
			}
			return reply(chat, BotMenu.hint(publicWebUrl, lang));
		}
		return BotMenu.tap(text)
				.map(tap -> reply(chat, BotMenu.answer(tap, publicWebUrl,
						tap.action() == BotMenu.Action.CUISINES ? publicCuisines() : List.of())))
				.orElseGet(() -> reply(chat, BotMenu.hint(publicWebUrl, lang)));
	}

	private static Reply reply(long chat, BotMenu.Answer answer) {
		return new Reply(chat, answer.text(), answer.markup(), null, answer.html());
	}

	/** Cuisines at least one public restaurant has (SPEC-013 §2.4); the same data as the public search. */
	private List<BotMenu.Cuisine> publicCuisines() {
		return jdbc.query("""
				SELECT c.slug, c.name_en, c.name_km FROM cuisines c
				WHERE EXISTS (SELECT 1 FROM restaurant_cuisines rc JOIN restaurants r ON r.id = rc.restaurant_id
				              WHERE rc.cuisine_id = c.id AND r.status = 'APPROVED')
				""", Map.of(), (rs, n) -> new BotMenu.Cuisine(rs.getString("slug"), rs.getString("name_en"),
				rs.getString("name_km")));
	}

	private void saveOffset(long updateId) {
		jdbc.update("UPDATE telegram_poll_state SET update_offset = GREATEST(update_offset, :next) WHERE id = 1",
				new MapSqlParameterSource("next", updateId + 1));
	}

	static byte[] hash(String code) {
		try {
			return MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.US_ASCII));
		}
		catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException(ex);
		}
	}
}
