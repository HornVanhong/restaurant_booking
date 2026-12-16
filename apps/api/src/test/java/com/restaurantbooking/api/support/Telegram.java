package com.restaurantbooking.api.support;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;

import com.restaurantbooking.api.support.Bookings.Venue;

/** Test steps for SPEC-011: issue a code through the API and use it from a chat through {@link TelegramStub}. */
public final class Telegram {

	private final Restaurants fx;
	private final JdbcTemplate jdbc;
	private final TelegramStub stub = TelegramStub.get();

	public Telegram(Bookings bookings) {
		this.fx = bookings.fx();
		this.jdbc = bookings.jdbc();
	}

	public TelegramStub stub() {
		return stub;
	}

	@SuppressWarnings("unchecked")
	public Map<String, Object> newCode(Venue v) {
		return fx.post(v.owner(), v.ownerBase() + "/telegram/link-codes", null).expectStatus().isCreated()
				.returnResult(Map.class).getResponseBody();
	}

	/** The code from a {@code t.me} link. */
	public static String code(Map<String, Object> links) {
		String url = (String) links.get("privateChatUrl");
		return url.substring(url.indexOf('=') + 1);
	}

	/** Sends {@code /start <code>} from a chat, as Telegram would deliver it. */
	public long send(long chatId, boolean group, String title, String code) {
		return stub.message(chatId, group ? "supergroup" : "private", title,
				group ? "/start@" + TelegramStub.BOT + " " + code : "/start " + code);
	}

	/** Links a chat to the venue and waits for it; returns the chat's row id. */
	public UUID link(Venue v, long chatId, boolean group) {
		int replies = stub.sentTo(chatId).size();
		send(chatId, group, group ? "Staff room" : null, code(newCode(v)));
		TelegramStub.await(() -> stub.sentTo(chatId).size() > replies);
		List<UUID> ids = jdbc.queryForList("SELECT id FROM telegram_chats WHERE restaurant_id = ? AND chat_id = ?",
				UUID.class, v.id(), chatId);
		if (ids.isEmpty()) {
			throw new AssertionError("chat not linked; bot said " + stub.sentTo(chatId));
		}
		return ids.getFirst();
	}

	public void language(TestApi.Session user, String locale) {
		jdbc.update("UPDATE users SET preferred_locale = ? WHERE id = ?", locale, user.userId());
	}

	/** Alert texts sent to a chat (bot replies to link codes left out). */
	public List<String> alerts(long chatId) {
		return stub.sentTo(chatId).stream().filter(t -> t.contains("\nhttps://web.test/")).toList();
	}

	/** Waits long enough for the 200 ms sender to have sent anything due. */
	public static void settle() {
		try {
			Thread.sleep(1500);
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
		}
	}
}
