package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Telegram;
import com.restaurantbooking.api.support.TelegramStub;
import com.restaurantbooking.api.support.TelegramStub.Answer;
import com.restaurantbooking.api.support.TelegramStub.Call;

import tools.jackson.databind.JsonNode;

/** The greeting for {@code /start} without a code: FR-037; SPEC-012 §2.1 to §2.4 (TC-259 to TC-263, TC-266). */
@IntegrationTest
class TelegramGreetingIT {

	private static final String INVALID = "This code is not valid. Create a new one in the dashboard.\n"
			+ "លេខកូដនេះមិនត្រឹមត្រូវទេ។ សូមបង្កើតលេខកូដថ្មីក្នុងផ្ទាំងគ្រប់គ្រង។";

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private final TelegramStub stub = TelegramStub.get();

	/** Sends a message from a chat and waits until the poller has moved past it. */
	private void say(long chat, String type, String text, String language) {
		long id = stub.message(chat, type, "private".equals(type) ? null : "Kitchen", text, language);
		TelegramStub.await(() -> jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state", Long.class) > id);
		Telegram.settle();
	}

	private Call only(long chat) {
		List<Call> calls = stub.sendCallsTo(chat);
		assertThat(calls).hasSize(1);
		return calls.getFirst();
	}

	/** The text of a message or the caption of a photo. */
	private static String text(Call call) {
		return call.body().has("caption") ? call.body().path("caption").asString() : call.body().path("text").asString();
	}

	/** Each button as {@code text -> kind:url}. */
	private static List<String> buttons(Call call) {
		List<String> out = new ArrayList<>();
		for (JsonNode row : call.body().path("reply_markup").path("inline_keyboard")) {
			List<String> r = new ArrayList<>();
			for (JsonNode b : row) {
				r.add(b.path("text").asString() + " -> " + (b.has("web_app") ? "web_app:" + b.path("web_app").path("url").asString()
						: "url:" + b.path("url").asString()));
			}
			out.add(String.join(" | ", r));
		}
		return out;
	}

	@Test // TC-259
	void aBareStartInAPrivateChatGetsOneBilingualGreetingWithButtons() {
		long chat = TelegramStub.newChatId(false);
		say(chat, "private", "/start", null);

		Call call = only(chat);
		assertThat(call.method()).isEqualTo("sendPhoto");
		assertThat(call.body().path("photo").asString()).isEqualTo("https://web.test/images/hero-palace.jpg");
		assertThat(call.body().path("parse_mode").asString()).isEqualTo("HTML");
		assertThat(text(call)).isEqualTo(Greeting.WELCOME)
				.contains("<b>Welcome to Restaurant Booking!</b>").contains("<b>សូមស្វាគមន៍មកកាន់ កក់តុអាហារ!</b>");
		assertThat(buttons(call)).containsExactly(
				"🍽️ Book a table -> web_app:https://web.test/en | 🇰🇭 ស្វែងរក និងកក់តុ -> web_app:https://web.test/km",
				"🔍 Restaurants -> web_app:https://web.test/en/restaurants"
						+ " | 📅 My reservations -> web_app:https://web.test/en/account/reservations",
				"🌐 Open in browser · បើកក្នុងកម្មវិធីរុករក -> url:https://web.test/en");
	}

	@Test // TC-260
	void aCodeKeepsTheLinkingFlowAndEverythingElseWithoutACodeIsGreeted() {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);

		long owner = TelegramStub.newChatId(false);
		tg.send(owner, false, null, Telegram.code(tg.newCode(v)));
		TelegramStub.await(() -> !stub.sentTo(owner).isEmpty());
		Telegram.settle();
		assertThat(only(owner).method()).isEqualTo("sendMessage");
		assertThat(text(only(owner))).startsWith("Connected to ");
		assertThat(only(owner).body().has("reply_markup")).isFalse();
		assertThat(only(owner).body().has("parse_mode")).isFalse();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE chat_id = ?", Integer.class, owner))
				.isOne();

		long typo = TelegramStub.newChatId(false);
		say(typo, "private", "/start AAAAAAAAAAAAAAAAAAAAAA", null);
		assertThat(text(only(typo))).isEqualTo(INVALID);
		assertThat(only(typo).body().has("reply_markup")).isFalse();

		for (String text : List.of("/start hello", "/help", "/start@" + TelegramStub.BOT, "  /start  ")) {
			long chat = TelegramStub.newChatId(false);
			say(chat, "private", text, null);
			assertThat(text(only(chat))).as(text).isEqualTo(Greeting.WELCOME);
		}

		for (String text : List.of("/start@other_bot", "/help@other_bot", "/settings", "hello", "/started")) {
			long chat = TelegramStub.newChatId(false);
			say(chat, "private", text, null);
			assertThat(stub.sentTo(chat)).as(text).isEmpty();
		}
	}

	@Test // TC-261 (TC-251 still runs unchanged in TelegramLinkIT)
	void groupsGetNoGreeting() {
		long group = TelegramStub.newChatId(true);
		say(group, "group", "/start", null);
		say(group, "supergroup", "/start@" + TelegramStub.BOT, null);
		say(group, "supergroup", "/help", null);

		assertThat(stub.sentTo(group)).isEmpty();
	}

	@Test // TC-262
	void theShortcutsFollowThePersonsTelegramLanguage() {
		for (String language : new String[] { "km", "km-KH" }) {
			long chat = TelegramStub.newChatId(false);
			say(chat, "private", "/start", language);
			assertThat(buttons(only(chat))).as(language).containsExactly(
					"🍽️ Book a table -> web_app:https://web.test/en | 🇰🇭 ស្វែងរក និងកក់តុ -> web_app:https://web.test/km",
					"🔍 ភោជនីយដ្ឋាន -> web_app:https://web.test/km/restaurants"
							+ " | 📅 ការកក់របស់ខ្ញុំ -> web_app:https://web.test/km/account/reservations",
					"🌐 Open in browser · បើកក្នុងកម្មវិធីរុករក -> url:https://web.test/km");
		}
		for (String language : new String[] { "en-US", "fr", null }) {
			long chat = TelegramStub.newChatId(false);
			say(chat, "private", "/start", language);
			assertThat(buttons(only(chat)).get(1)).as(String.valueOf(language))
					.isEqualTo("🔍 Restaurants -> web_app:https://web.test/en/restaurants"
							+ " | 📅 My reservations -> web_app:https://web.test/en/account/reservations");
		}
	}

	@Test // TC-263
	void greetingsStoreNothing() {
		String counts = """
				SELECT (SELECT count(*) FROM telegram_chats) || '/' || (SELECT count(*) FROM telegram_link_codes) || '/'
				    || (SELECT count(*) FROM audit_events) || '/' || (SELECT count(*) FROM notifications)
				""";
		String before = jdbc.queryForObject(counts, String.class);
		long offset = jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state", Long.class);

		long a = TelegramStub.newChatId(false);
		long b = TelegramStub.newChatId(false);
		say(a, "private", "/start", "km");
		say(b, "private", "/help", "en");
		say(a, "private", "/start again", null);

		assertThat(stub.sentTo(a)).hasSize(2);
		assertThat(stub.sentTo(b)).hasSize(1);
		assertThat(jdbc.queryForObject(counts, String.class)).isEqualTo(before);
		assertThat(jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state", Long.class))
				.isGreaterThan(offset);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE chat_id IN (?, ?)", Integer.class, a, b))
				.isZero();
	}

	@Test // TC-266
	void aPictureTelegramCannotFetchFallsBackToTheSameGreetingAsText() {
		long chat = TelegramStub.newChatId(false);
		stub.script(chat, Answer.error(400, "Bad Request: wrong file identifier/HTTP URL specified"));
		say(chat, "private", "/start", "km");

		List<Call> calls = stub.sendCallsTo(chat);
		assertThat(calls).extracting(Call::method).containsExactly("sendPhoto", "sendMessage");
		Call fallback = calls.get(1);
		assertThat(fallback.body().path("text").asString()).isEqualTo(Greeting.WELCOME);
		assertThat(fallback.body().path("parse_mode").asString()).isEqualTo("HTML");
		assertThat(buttons(fallback)).isEqualTo(buttons(calls.get(0)));

		long blocked = TelegramStub.newChatId(false);
		stub.script(blocked, Answer.error(403, "Forbidden: bot was blocked by the user"));
		say(blocked, "private", "/start", null);
		assertThat(stub.sendCallsTo(blocked)).extracting(Call::method).containsExactly("sendPhoto");
	}
}
