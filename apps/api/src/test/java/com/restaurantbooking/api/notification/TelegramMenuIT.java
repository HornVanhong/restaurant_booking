package com.restaurantbooking.api.notification;

import static com.restaurantbooking.api.support.BotChat.inline;
import static com.restaurantbooking.api.support.BotChat.menu;
import static com.restaurantbooking.api.support.BotChat.text;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.BotChat;
import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.Telegram;
import com.restaurantbooking.api.support.TelegramStub;
import com.restaurantbooking.api.support.TelegramStub.Call;
import com.restaurantbooking.api.support.TestApi;

/** The menu in private chats: FR-038; SPEC-013 §2.1 to §2.6 (TC-267 to TC-271, TC-273). */
@IntegrationTest
class TelegramMenuIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Test // TC-267
	void startGivesTheMenuWithItsSettingsInThePersonsLanguage() {
		BotChat bot = new BotChat(jdbc);
		long en = TelegramStub.newChatId(false);
		Call call = bot.ask(en, "/start", "en");
		var markup = call.body().path("reply_markup");
		assertThat(markup.path("resize_keyboard").asBoolean()).isTrue();
		assertThat(markup.path("is_persistent").asBoolean()).isTrue();
		assertThat(markup.path("input_field_placeholder").asString()).isEqualTo("Choose from the menu");
		assertThat(menu(call)).isEqualTo(TelegramGreetingIT.EN_MENU);
		List<Integer> sizes = new java.util.ArrayList<>();
		markup.path("keyboard").forEach(row -> sizes.add(row.size()));
		assertThat(sizes).containsExactly(2, 2, 2, 1);

		long km = TelegramStub.newChatId(false);
		assertThat(menu(bot.ask(km, "/start", "km"))).isEqualTo(TelegramGreetingIT.KM_MENU);
	}

	@Test // TC-268
	void theLanguageButtonSwapsTheMenuAndEveryLabelIsAnsweredInItsOwnLanguage() {
		BotChat bot = new BotChat(jdbc);
		long chat = TelegramStub.newChatId(false);

		Call toEnglish = bot.ask(chat, "🌐 ផ្លាស់ប្តូរភាសា", "km");
		assertThat(text(toEnglish)).isEqualTo("🌐 Menu: English");
		assertThat(menu(toEnglish)).isEqualTo(TelegramGreetingIT.EN_MENU);

		Call toKhmer = bot.ask(chat, "🌐 Language", "km");
		assertThat(text(toKhmer)).isEqualTo("🌐 ម៉ឺនុយ៖ ខ្មែរ");
		assertThat(menu(toKhmer)).isEqualTo(TelegramGreetingIT.KM_MENU);

		// The person's Telegram language is Khmer, but the English label is answered in English.
		assertThat(text(bot.ask(chat, "📚 Help & guide", "km"))).startsWith("📚 <b>How to book a table</b>");
		assertThat(text(bot.ask(chat, "📚 ការណែនាំ & ជំនួយ", "en"))).startsWith("📚 <b>របៀបកក់តុ</b>");
		assertThat(text(bot.ask(chat, "  🍽️ Book a table ", "km"))).isEqualTo("🍽️ Book a table: https://web.test/en");
		assertThat(text(bot.ask(chat, "🔍 ស្វែងរកហាង", "en")))
				.isEqualTo("🔍 ស្វែងរកហាង: https://web.test/km/restaurants");
	}

	@Test // TC-269
	void cuisinesListOnlyThoseOfPublicRestaurantsWithLinks() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		TestApi.Session admin = fx.admin();
		TestApi.Session owner = fx.owner();
		String tag = UUID.randomUUID().toString().substring(0, 8);
		// Digits sort before letters, so these come first among the cuisines other tests made.
		UUID listed = fx.cuisine(admin, "000 Aa " + tag);
		UUID hidden = fx.cuisine(admin, "000 Ab " + tag);
		fx.approved(owner, admin, "Listed " + tag, listed);
		fx.completeDraft(owner, "Draft " + tag, hidden);
		int expected = jdbc.queryForObject("""
				SELECT count(*) FROM cuisines c WHERE EXISTS (SELECT 1 FROM restaurant_cuisines rc
				    JOIN restaurants r ON r.id = rc.restaurant_id WHERE rc.cuisine_id = c.id AND r.status = 'APPROVED')
				""", Integer.class);

		BotChat bot = new BotChat(jdbc);
		long chat = TelegramStub.newChatId(false);
		Call en = bot.ask(chat, "🍜 Cuisines", null);
		assertThat(text(en)).isEqualTo("🍜 Cuisines on Restaurant Booking: " + expected);
		assertThat(en.body().has("parse_mode")).isFalse();
		List<String> rows = inline(en);
		assertThat(rows.getFirst()).startsWith("000 Aa " + tag + " -> web_app:https://web.test/en/restaurants?cuisine="
				+ fx.cuisineSlug(listed));
		assertThat(String.join("\n", rows)).doesNotContain("000 Ab " + tag);
		assertThat(rows.getLast()).isEqualTo(expected > BotMenu.MAX_CUISINES
				? "🔍 See all " + expected + " cuisines -> web_app:https://web.test/en/restaurants"
				: "🔍 All restaurants -> web_app:https://web.test/en/restaurants");

		Call km = bot.ask(chat, "🍜 ប្រភេទម្ហូប", null);
		assertThat(text(km)).isEqualTo("🍜 ប្រភេទម្ហូបនៅលើ កក់តុអាហារ៖ " + expected);
		assertThat(String.join("\n", inline(km)))
				.contains("km-000 Aa " + tag + " -> web_app:https://web.test/km/restaurants?cuisine=" + fx.cuisineSlug(listed))
				.doesNotContain("km-000 Ab " + tag);
	}

	@Test // TC-270
	void ownersAndGuideAnswersWithTheirButtons() {
		BotChat bot = new BotChat(jdbc);
		long chat = TelegramStub.newChatId(false);

		Call owners = bot.ask(chat, "👨‍🍳 For owners", null);
		assertThat(owners.body().path("parse_mode").asString()).isEqualTo("HTML");
		assertThat(text(owners)).startsWith("👨‍🍳 <b>For restaurant owners</b>")
				.contains("<b>I own a restaurant</b>", "<b>Telegram alerts</b>", "<b>Connect a Telegram chat</b>");
		assertThat(inline(owners)).containsExactly("🧑‍💼 Owner dashboard -> web_app:https://web.test/en/owner"
				+ " | 📝 Register your restaurant -> web_app:https://web.test/en/register");

		Call ownersKm = bot.ask(chat, "👨‍🍳 សម្រាប់ម្ចាស់ហាង", null);
		assertThat(text(ownersKm)).startsWith("👨‍🍳 <b>សម្រាប់ម្ចាស់ភោជនីយដ្ឋាន</b>")
				.contains("<b>ការជូនដំណឹង Telegram</b>", "<b>ភ្ជាប់ការជជែក Telegram</b>");
		assertThat(inline(ownersKm)).containsExactly("🧑‍💼 ផ្ទាំងគ្រប់គ្រង -> web_app:https://web.test/km/owner"
				+ " | 📝 ចុះឈ្មោះភោជនីយដ្ឋាន -> web_app:https://web.test/km/register");

		Call guide = bot.ask(chat, "📚 Help & guide", null);
		assertThat(text(guide)).startsWith("📚 <b>How to book a table</b>").contains("Open in browser");
		assertThat(inline(guide)).containsExactly("🌐 Open in browser · បើកក្នុងកម្មវិធីរុករក -> url:https://web.test/en");

		Call help = bot.ask(chat, "/help", "km");
		assertThat(text(help)).startsWith("📚 <b>របៀបកក់តុ</b>");
		assertThat(inline(help)).containsExactly("🌐 Open in browser · បើកក្នុងកម្មវិធីរុករក -> url:https://web.test/km");
		assertThat(help.body().path("parse_mode").asString()).isEqualTo("HTML");
	}

	@Test // TC-271
	void otherTextGetsTheHintWhileGroupsAndLinkingAreUnchanged() {
		BotChat bot = new BotChat(jdbc);
		long chat = TelegramStub.newChatId(false);
		for (String text : List.of("hello", "/settings", "/started")) {
			Call hint = bot.ask(chat, text, "km");
			assertThat(text(hint)).as(text).isEqualTo(BotMenu.HINT);
			assertThat(menu(hint)).as(text).isEqualTo(TelegramGreetingIT.KM_MENU);
		}

		long group = TelegramStub.newChatId(true);
		for (String text : List.of("🍜 Cuisines", "🌐 ផ្លាស់ប្តូរភាសា", "📚 Help & guide", "hello", "/start", "/settings")) {
			bot.say(group, "supergroup", text, null);
		}
		assertThat(bot.stub().sentTo(group)).isEmpty();

		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);
		long owner = TelegramStub.newChatId(false);
		tg.link(v, owner, false);
		Call linked = bot.only(owner);
		assertThat(text(linked)).startsWith("Connected to ");
		assertThat(linked.body().has("reply_markup")).isFalse();
	}

	@Test // TC-273
	void menuTapsStoreNothing() {
		BotChat bot = new BotChat(jdbc);
		String counts = """
				SELECT (SELECT count(*) FROM telegram_chats) || '/' || (SELECT count(*) FROM telegram_link_codes) || '/'
				    || (SELECT count(*) FROM audit_events) || '/' || (SELECT count(*) FROM notifications) || '/'
				    || (SELECT count(*) FROM cuisines) || '/' || (SELECT count(*) FROM users)
				""";
		String before = jdbc.queryForObject(counts, String.class);
		long chat = TelegramStub.newChatId(false);
		for (String text : List.of("/start", "🌐 Language", "🍜 ប្រភេទម្ហូប", "👨‍🍳 For owners", "📚 Help & guide", "/help",
				"🍽️ Book a table", "hello")) {
			bot.ask(chat, text, "km");
		}
		assertThat(jdbc.queryForObject(counts, String.class)).isEqualTo(before);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_chats WHERE chat_id = ?", Integer.class, chat))
				.isZero();
	}
}
