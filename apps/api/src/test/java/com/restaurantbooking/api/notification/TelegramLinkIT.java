package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.Telegram;
import com.restaurantbooking.api.support.TelegramStub;
import com.restaurantbooking.api.support.TelegramStub.Answer;

/** Linking and removing chats: FR-035, NFR-001; SPEC-011 §2.3 (TC-245 to TC-249, TC-251). */
@IntegrationTest
@SuppressWarnings("unchecked")
class TelegramLinkIT {

	private static final String INVALID = "This code is not valid. Create a new one in the dashboard.\n"
			+ "លេខកូដនេះមិនត្រឹមត្រូវទេ។ សូមបង្កើតលេខកូដថ្មីក្នុងផ្ទាំងគ្រប់គ្រង។";

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	private TelegramPoller poller;

	private String name(Venue v) {
		return jdbc.queryForObject("SELECT name FROM restaurants WHERE id = ?", String.class, v.id());
	}

	private int chats(Venue v) {
		return jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE restaurant_id = ?", Integer.class, v.id());
	}

	/** Sends a code from a chat and waits for the bot's answer. */
	private String reply(Telegram tg, long chat, boolean group, String code) {
		int before = tg.stub().sentTo(chat).size();
		tg.send(chat, group, group ? "Kitchen" : null, code);
		TelegramStub.await(() -> tg.stub().sentTo(chat).size() > before);
		return tg.stub().sentTo(chat).getLast();
	}

	@Test // TC-245
	void aPrivateChatAndAGroupAreLinkedInTheOwnersLanguageAndAudited() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);

		Map<String, Object> links = tg.newCode(v);
		assertThat((String) links.get("privateChatUrl")).matches("https://t\\.me/test_alert_bot\\?start=[A-Za-z0-9_-]{22}");
		assertThat((String) links.get("groupChatUrl"))
				.isEqualTo("https://t.me/test_alert_bot?startgroup=" + Telegram.code(links));
		assertThat(links).containsKey("expiresAt");
		long person = TelegramStub.newChatId(false);
		assertThat(reply(tg, person, false, Telegram.code(links)))
				.isEqualTo("Connected to " + name(v) + ". Booking alerts will appear here.");

		tg.language(v.owner(), "km");
		long group = TelegramStub.newChatId(true);
		assertThat(reply(tg, group, true, Telegram.code(tg.newCode(v))))
				.isEqualTo("បានភ្ជាប់ជាមួយ " + name(v) + "។ ការជូនដំណឹងអំពីការកក់នឹងបង្ហាញនៅទីនេះ។");

		List<Map<String, Object>> rows = jdbc.queryForList(
				"SELECT chat_id, chat_type, title, locale, linked_by_user_id FROM telegram_chats WHERE restaurant_id = ? "
						+ "ORDER BY linked_at", v.id());
		assertThat(rows).hasSize(2);
		assertThat(rows.get(0)).containsEntry("chat_id", person).containsEntry("chat_type", "private")
				.containsEntry("title", null).containsEntry("locale", "en")
				.containsEntry("linked_by_user_id", v.owner().userId());
		assertThat(rows.get(1)).containsEntry("chat_id", group).containsEntry("chat_type", "supergroup")
				.containsEntry("title", "Kitchen").containsEntry("locale", "km");
		assertThat(jdbc.queryForList("SELECT actor_user_id::text || ' ' || details::text FROM audit_events "
				+ "WHERE restaurant_id = ? AND action = 'TELEGRAM_CHAT_LINKED' ORDER BY occurred_at", String.class, v.id()))
				.containsExactly(v.owner().userId() + " {\"chatType\": \"private\"}",
						v.owner().userId() + " {\"chatType\": \"supergroup\"}");

		Map<String, Object> view = fx.get(v.owner(), v.ownerBase() + "/telegram").expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		assertThat(view).containsEntry("enabled", true).containsEntry("available", true)
				.containsEntry("botUsername", "test_alert_bot").containsEntry("maxChats", 3);
		assertThat((List<Map<String, Object>>) view.get("chats")).extracting(c -> c.get("type") + "/" + c.get("title"))
				.containsExactly("private/null", "supergroup/Kitchen");
	}

	@Test // TC-246
	void anExpiredUsedOrUnknownCodeLinksNothing() {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);

		String expired = Telegram.code(tg.newCode(v));
		jdbc.update("UPDATE telegram_link_codes SET created_at = now() - interval '16 minutes', "
				+ "expires_at = now() - interval '1 minute' WHERE restaurant_id = ? AND used_at IS NULL", v.id());
		assertThat(reply(tg, TelegramStub.newChatId(false), false, expired)).isEqualTo(INVALID);

		String once = Telegram.code(tg.newCode(v));
		reply(tg, TelegramStub.newChatId(false), false, once);
		assertThat(chats(v)).isEqualTo(1);
		assertThat(reply(tg, TelegramStub.newChatId(true), true, once)).isEqualTo(INVALID);

		assertThat(reply(tg, TelegramStub.newChatId(false), false, "AAAAAAAAAAAAAAAAAAAAAA")).isEqualTo(INVALID);

		// A command for another bot in a shared group is not ours: no answer at all.
		long other = TelegramStub.newChatId(true);
		tg.stub().message(other, "group", "Shared", "/start@some_other_bot " + Telegram.code(tg.newCode(v)));
		Telegram.settle();
		assertThat(tg.stub().sentTo(other)).isEmpty();
		assertThat(chats(v)).isEqualTo(1);
	}

	@Test // TC-247
	void aFourthChatIsRefused() {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);
		tg.link(v, TelegramStub.newChatId(false), false);
		tg.link(v, TelegramStub.newChatId(true), true);
		String older = Telegram.code(tg.newCode(v));
		tg.link(v, TelegramStub.newChatId(true), true);

		bk.fx().post(v.owner(), v.ownerBase() + "/telegram/link-codes", null).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("TELEGRAM_CHAT_LIMIT");
		assertThat(reply(tg, TelegramStub.newChatId(false), false, older))
				.isEqualTo(name(v) + " already has 3 connected chats. Remove one in the dashboard first.");
		assertThat(chats(v)).isEqualTo(3);
	}

	@Test // TC-248
	void chatsBelongToOneRestaurantAndOnlyItsOwnerSeesThem() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Telegram tg = new Telegram(bk);
		Venue a = bk.venue(4);
		Venue b = bk.venue(4);
		long chat = TelegramStub.newChatId(false);
		UUID row = tg.link(a, chat, false);

		bk.bookOk(fx.customer(), b, Bookings.at(b, Bookings.date(b, 3), "19:00"), 2);
		Telegram.settle();
		assertThat(tg.alerts(chat)).isEmpty();

		String base = a.ownerBase() + "/telegram";
		fx.get(b.owner(), base).expectStatus().isNotFound();
		fx.post(b.owner(), base + "/link-codes", null).expectStatus().isNotFound();
		fx.delete(b.owner(), base + "/chats/" + row).expectStatus().isNotFound();
		fx.delete(b.owner(), b.ownerBase() + "/telegram/chats/" + row).expectStatus().isNotFound();
		fx.delete(a.owner(), a.ownerBase() + "/telegram/chats/" + UUID.randomUUID()).expectStatus().isNotFound();
		fx.get(fx.customer(), base).expectStatus().isForbidden();
		fx.get(null, base).expectStatus().isUnauthorized();
		assertThat(chats(a)).isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_link_codes WHERE restaurant_id = ?",
				Integer.class, a.id())).isEqualTo(1);
	}

	@Test // TC-249
	void aRemovedChatGetsNothingMoreAndItsPendingAlertIsDropped() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4, 4);
		long chat = TelegramStub.newChatId(true);
		UUID row = tg.link(v, chat, true);
		tg.stub().script(chat, Answer.error(500, "x"), Answer.error(500, "x"), Answer.error(500, "x"));
		UUID first = bk.bookOk(fx.customer(), v, Bookings.at(v, Bookings.date(v, 3), "19:00"), 2);
		TelegramStub.await(() -> jdbc.queryForObject(
				"SELECT attempts FROM notifications WHERE reservation_id = ?", Integer.class, first) >= 1);

		fx.delete(v.owner(), v.ownerBase() + "/telegram/chats/" + row).expectStatus().isNoContent();
		int calls = tg.stub().sendCallsTo(chat).size();
		bk.bookOk(fx.customer(), v, Bookings.at(v, Bookings.date(v, 4), "19:00"), 2);
		Telegram.settle();
		Telegram.settle();

		assertThat(tg.stub().sendCallsTo(chat)).hasSize(calls);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM notifications WHERE restaurant_id = ?", Integer.class,
				v.id())).isZero();
		assertThat(jdbc.queryForObject("SELECT details::text FROM audit_events WHERE target_id = ? "
				+ "AND action = 'TELEGRAM_CHAT_REMOVED'", String.class, row)).isEqualTo("{\"chatType\": \"supergroup\"}");
	}

	@Test // TC-251
	void handledUpdatesAreNotHandledAgainAfterARestartAndOtherUpdatesAreIgnored() {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);
		long chat = TelegramStub.newChatId(false);
		long update = tg.send(chat, false, null, Telegram.code(tg.newCode(v)));
		TelegramStub.await(() -> tg.stub().sentTo(chat).size() == 1);
		TelegramStub.await(() -> jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state", Long.class) > update);

		poller.stop();
		poller.start();
		long stranger = TelegramStub.newChatId(true);
		String unused = Telegram.code(tg.newCode(v));
		tg.stub().raw("edited_message", Map.of("message_id", 2, "date", 0,
				"chat", Map.of("id", stranger, "type", "group", "title", "Edits"), "text", "/start " + unused));
		tg.stub().raw("channel_post", Map.of("message_id", 3, "date", 0,
				"chat", Map.of("id", stranger, "type", "channel", "title", "News"), "text", "/start " + unused));
		tg.stub().message(stranger, "channel", "News", "/start " + unused);
		tg.stub().message(stranger, "group", "Chat", "/help");
		long last = tg.stub().message(stranger, "group", "Chat", "hello");
		TelegramStub.await(() -> jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state", Long.class) > last);
		Telegram.settle();

		assertThat(tg.stub().sentTo(chat)).hasSize(1);
		assertThat(tg.stub().sentTo(stranger)).isEmpty();
		assertThat(chats(v)).isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE chat_id = ?", Integer.class, stranger))
				.isZero();
		assertThat(jdbc.queryForObject("SELECT used_at IS NULL FROM telegram_link_codes WHERE code_hash = sha256(?)",
				Boolean.class, unused.getBytes())).isTrue();
	}
}
