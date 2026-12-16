package com.restaurantbooking.api.notification;

import static com.restaurantbooking.api.support.BotChat.inline;
import static com.restaurantbooking.api.support.BotChat.menu;
import static com.restaurantbooking.api.support.BotChat.text;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.BotChat;
import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Telegram;
import com.restaurantbooking.api.support.TelegramStub;
import com.restaurantbooking.api.support.TelegramStub.Answer;
import com.restaurantbooking.api.support.TelegramStub.Call;

/**
 * The greeting for {@code /start} without a code: FR-037 as changed by CR-007; SPEC-012 §2.1 to §2.4 with SPEC-013
 * §2.2 (TC-259 to TC-263, TC-266).
 */
@IntegrationTest
class TelegramGreetingIT {

	private static final String INVALID = "This code is not valid. Create a new one in the dashboard.\n"
			+ "លេខកូដនេះមិនត្រឹមត្រូវទេ។ សូមបង្កើតលេខកូដថ្មីក្នុងផ្ទាំងគ្រប់គ្រង។";

	static final List<String> EN_MENU = List.of(
			"🍽️ Book a table -> web_app:https://web.test/en | 🔍 Restaurants -> web_app:https://web.test/en/restaurants",
			"📅 My reservations -> web_app:https://web.test/en/account/reservations | 🍜 Cuisines -> text",
			"👨‍🍳 For owners -> text | 🌐 Language -> text",
			"📚 Help & guide -> text");
	static final List<String> KM_MENU = List.of(
			"🍽️ កក់តុអាហារ -> web_app:https://web.test/km | 🔍 ស្វែងរកហាង -> web_app:https://web.test/km/restaurants",
			"📅 ការកក់របស់ខ្ញុំ -> web_app:https://web.test/km/account/reservations | 🍜 ប្រភេទម្ហូប -> text",
			"👨‍🍳 សម្រាប់ម្ចាស់ហាង -> text | 🌐 ផ្លាស់ប្តូរភាសា -> text",
			"📚 ការណែនាំ & ជំនួយ -> text");

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-259
	void aBareStartInAPrivateChatGetsOnePhotoCardCarryingTheMenu() {
		BotChat bot = new BotChat(jdbc);
		long chat = TelegramStub.newChatId(false);
		bot.say(chat, "private", "/start", null);

		Call call = bot.only(chat);
		assertThat(call.method()).isEqualTo("sendPhoto");
		assertThat(call.body().path("photo").asString()).isEqualTo("https://web.test/images/telegram-welcome.jpg");
		assertThat(call.body().path("parse_mode").asString()).isEqualTo("HTML");
		assertThat(text(call)).isEqualTo(Greeting.WELCOME)
				.contains("<b>Welcome to Restaurant Booking!</b>").contains("<b>សូមស្វាគមន៍មកកាន់ កក់តុអាហារ!</b>");
		assertThat(menu(call)).isEqualTo(EN_MENU);
		assertThat(inline(call)).isEmpty();
	}

	@Test // TC-260
	void aCodeKeepsTheLinkingFlowAndEveryStartWithoutACodeIsGreeted() {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		BotChat bot = new BotChat(jdbc);
		Venue v = bk.venue(4);

		long owner = TelegramStub.newChatId(false);
		tg.send(owner, false, null, Telegram.code(tg.newCode(v)));
		TelegramStub.await(() -> !bot.stub().sentTo(owner).isEmpty());
		Telegram.settle();
		assertThat(bot.only(owner).method()).isEqualTo("sendMessage");
		assertThat(text(bot.only(owner))).startsWith("Connected to ");
		assertThat(bot.only(owner).body().has("reply_markup")).isFalse();
		assertThat(bot.only(owner).body().has("parse_mode")).isFalse();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE chat_id = ?", Integer.class, owner))
				.isOne();

		long typo = TelegramStub.newChatId(false);
		bot.say(typo, "private", "/start AAAAAAAAAAAAAAAAAAAAAA", null);
		assertThat(text(bot.only(typo))).isEqualTo(INVALID);
		assertThat(bot.only(typo).body().has("reply_markup")).isFalse();

		for (String text : List.of("/start hello", "/start@" + TelegramStub.BOT, "  /start  ")) {
			long chat = TelegramStub.newChatId(false);
			bot.say(chat, "private", text, null);
			assertThat(text(bot.only(chat))).as(text).isEqualTo(Greeting.WELCOME);
		}

		for (String text : List.of("/start@other_bot", "/help@other_bot")) {
			long chat = TelegramStub.newChatId(false);
			bot.say(chat, "private", text, null);
			assertThat(bot.stub().sentTo(chat)).as(text).isEmpty();
		}
	}

	@Test // TC-261 (TC-251 still runs unchanged in TelegramLinkIT)
	void groupsGetNoGreeting() {
		BotChat bot = new BotChat(jdbc);
		long group = TelegramStub.newChatId(true);
		bot.say(group, "group", "/start", null);
		bot.say(group, "supergroup", "/start@" + TelegramStub.BOT, null);
		bot.say(group, "supergroup", "/help", null);

		assertThat(bot.stub().sentTo(group)).isEmpty();
	}

	@Test // TC-262
	void theMenuFollowsThePersonsTelegramLanguage() {
		BotChat bot = new BotChat(jdbc);
		for (String language : new String[] { "km", "km-KH" }) {
			long chat = TelegramStub.newChatId(false);
			bot.say(chat, "private", "/start", language);
			assertThat(menu(bot.only(chat))).as(language).isEqualTo(KM_MENU);
			assertThat(bot.only(chat).body().path("reply_markup").path("input_field_placeholder").asString())
					.isEqualTo("ជ្រើសរើសពីម៉ឺនុយ");
		}
		for (String language : new String[] { "en-US", "fr", null }) {
			long chat = TelegramStub.newChatId(false);
			bot.say(chat, "private", "/start", language);
			assertThat(menu(bot.only(chat))).as(String.valueOf(language)).isEqualTo(EN_MENU);
		}
	}

	@Test // TC-263
	void greetingsStoreNothing() {
		BotChat bot = new BotChat(jdbc);
		String counts = """
				SELECT (SELECT count(*) FROM telegram_chats) || '/' || (SELECT count(*) FROM telegram_link_codes) || '/'
				    || (SELECT count(*) FROM audit_events) || '/' || (SELECT count(*) FROM notifications)
				""";
		String before = jdbc.queryForObject(counts, String.class);
		long offset = jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state", Long.class);

		long a = TelegramStub.newChatId(false);
		long b = TelegramStub.newChatId(false);
		bot.say(a, "private", "/start", "km");
		bot.say(b, "private", "/start", "en");
		bot.say(a, "private", "/start again", null);

		assertThat(bot.stub().sentTo(a)).hasSize(2);
		assertThat(bot.stub().sentTo(b)).hasSize(1);
		assertThat(jdbc.queryForObject(counts, String.class)).isEqualTo(before);
		assertThat(jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state", Long.class))
				.isGreaterThan(offset);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE chat_id IN (?, ?)", Integer.class, a, b))
				.isZero();
	}

	@Test // TC-266
	void aPictureTelegramCannotFetchFallsBackToTheSameGreetingAsText() {
		BotChat bot = new BotChat(jdbc);
		long chat = TelegramStub.newChatId(false);
		bot.stub().script(chat, Answer.error(400, "Bad Request: wrong file identifier/HTTP URL specified"));
		bot.say(chat, "private", "/start", "km");

		List<Call> calls = bot.stub().sendCallsTo(chat);
		assertThat(calls).extracting(Call::method).containsExactly("sendPhoto", "sendMessage");
		Call fallback = calls.get(1);
		assertThat(fallback.body().path("text").asString()).isEqualTo(Greeting.WELCOME);
		assertThat(fallback.body().path("parse_mode").asString()).isEqualTo("HTML");
		assertThat(menu(fallback)).isEqualTo(KM_MENU);

		long blocked = TelegramStub.newChatId(false);
		bot.stub().script(blocked, Answer.error(403, "Forbidden: bot was blocked by the user"));
		bot.say(blocked, "private", "/start", null);
		assertThat(bot.stub().sendCallsTo(blocked)).extracting(Call::method).containsExactly("sendPhoto");
	}
}
