package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import com.restaurantbooking.api.notification.BotMenu.Action;
import com.restaurantbooking.api.notification.BotMenu.Answer;
import com.restaurantbooking.api.notification.BotMenu.Cuisine;
import com.restaurantbooking.api.notification.BotMenu.Tap;

/** The menu and its answers: FR-038; SPEC-013 §2.1 to §2.6 (TC-272). */
@SuppressWarnings("unchecked")
class BotMenuTest {

	private static final String HTTPS = "https://example.com";
	private static final String HTTP = "http://localhost:3000";

	private static List<List<Map<String, Object>>> rows(Map<String, Object> markup, String key) {
		return (List<List<Map<String, Object>>>) markup.get(key);
	}

	@Test // TC-272
	void theMenuHasMiniAppsOnlyWithHttps() {
		Map<String, Object> https = BotMenu.menu(HTTPS, "en");
		assertThat(https).containsEntry("resize_keyboard", true).containsEntry("is_persistent", true)
				.containsEntry("input_field_placeholder", "Choose from the menu");
		List<List<Map<String, Object>>> rows = rows(https, "keyboard");
		assertThat(rows).extracting(List::size).containsExactly(2, 2, 2, 1);
		assertThat(rows.get(0).get(0)).isEqualTo(Map.of("text", "🍽️ Book a table", "web_app", Map.of("url", HTTPS + "/en")));
		assertThat(rows.get(0).get(1).get("web_app")).isEqualTo(Map.of("url", HTTPS + "/en/restaurants"));
		assertThat(rows.get(1).get(0).get("web_app")).isEqualTo(Map.of("url", HTTPS + "/en/account/reservations"));
		assertThat(rows.get(1).get(1)).isEqualTo(Map.of("text", "🍜 Cuisines"));

		Map<String, Object> http = BotMenu.menu(HTTP, "km");
		assertThat(http).containsEntry("input_field_placeholder", "ជ្រើសរើសពីម៉ឺនុយ");
		assertThat(rows(http, "keyboard").stream().flatMap(List::stream)).allSatisfy(b -> assertThat(b).containsOnlyKeys("text"))
				.extracting(b -> b.get("text")).containsExactly("🍽️ កក់តុអាហារ", "🔍 ស្វែងរកហាង", "📅 ការកក់របស់ខ្ញុំ",
						"🍜 ប្រភេទម្ហូប", "👨‍🍳 សម្រាប់ម្ចាស់ហាង", "🌐 ផ្លាស់ប្តូរភាសា", "📚 ការណែនាំ & ជំនួយ");
	}

	@Test // TC-272
	void labelsAreRecognisedInBothLanguagesAfterTrimming() {
		for (Action action : Action.values()) {
			assertThat(BotMenu.tap(" " + BotMenu.label(action, "en") + "\n")).contains(new Tap(action, "en"));
			assertThat(BotMenu.tap(BotMenu.label(action, "km"))).contains(new Tap(action, "km"));
		}
		assertThat(BotMenu.tap("Cuisines")).isEmpty();
		assertThat(BotMenu.tap("🍜 cuisines")).isEmpty();
	}

	@Test // TC-272
	void siteLabelsAnswerWithTheAddress() {
		assertThat(BotMenu.answer(new Tap(Action.RESERVATIONS, "km"), HTTP, List.of()))
				.isEqualTo(new Answer("📅 ការកក់របស់ខ្ញុំ: " + HTTP + "/km/account/reservations", false, null));
		assertThat(BotMenu.answer(new Tap(Action.BOOK, "en"), HTTPS, List.of()).text())
				.isEqualTo("🍽️ Book a table: " + HTTPS + "/en");
	}

	@Test // TC-272
	void cuisinesAreSortedCappedAndFallBackToTextWithoutHttps() {
		List<Cuisine> some = List.of(new Cuisine("thai", "Thai", "ថៃ"), new Cuisine("khmer", "Khmer", "ខ្មែរ"),
				new Cuisine("cafe", "café", "កាហ្វេ"));
		Answer https = BotMenu.answer(new Tap(Action.CUISINES, "en"), HTTPS, some);
		assertThat(https.text()).isEqualTo("🍜 Cuisines on Restaurant Booking: 3");
		assertThat(https.html()).isFalse();
		List<List<Map<String, Object>>> rows = rows(https.markup(), "inline_keyboard");
		assertThat(rows).extracting(List::size).containsExactly(2, 1, 1);
		assertThat(rows.stream().flatMap(List::stream)).extracting(b -> b.get("text"))
				.containsExactly("café", "Khmer", "Thai", "🔍 All restaurants");
		assertThat(rows.get(0).get(0).get("web_app")).isEqualTo(Map.of("url", HTTPS + "/en/restaurants?cuisine=cafe"));

		Answer http = BotMenu.answer(new Tap(Action.CUISINES, "km"), HTTP, some);
		assertThat(http.markup()).isNull();
		assertThat(http.text()).startsWith("🍜 ប្រភេទម្ហូបនៅលើ កក់តុអាហារ៖ 3\n")
				.contains("ខ្មែរ: " + HTTP + "/km/restaurants?cuisine=khmer")
				.endsWith("🔍 ភោជនីយដ្ឋានទាំងអស់: " + HTTP + "/km/restaurants");

		List<Cuisine> many = IntStream.rangeClosed(1, 27)
				.mapToObj(i -> new Cuisine("c" + i, "Cuisine %02d".formatted(i), "ម្ហូប %02d".formatted(i))).toList();
		List<List<Map<String, Object>>> capped = rows(BotMenu.answer(new Tap(Action.CUISINES, "en"), HTTPS, many).markup(),
				"inline_keyboard");
		assertThat(capped).hasSize(11);
		assertThat(capped.stream().flatMap(List::stream).count()).isEqualTo(21);
		assertThat(capped.getLast().getFirst()).containsEntry("text", "🔍 See all 27 cuisines");
		assertThat(capped.get(9).get(1)).containsEntry("text", "Cuisine 20");

		Answer none = BotMenu.answer(new Tap(Action.CUISINES, "en"), HTTPS, List.of());
		assertThat(none.text()).isEqualTo("🍜 No cuisines yet.");
		assertThat(rows(none.markup(), "inline_keyboard")).singleElement().asList().singleElement()
				.isEqualTo(Map.of("text", "🔍 All restaurants", "web_app", Map.of("url", HTTPS + "/en/restaurants")));
	}

	@Test // TC-272
	void languageOwnersHelpAndHint() {
		Answer toEnglish = BotMenu.answer(new Tap(Action.LANGUAGE, "km"), HTTPS, List.of());
		assertThat(toEnglish.text()).isEqualTo("🌐 Menu: English");
		assertThat(toEnglish.markup()).isEqualTo(BotMenu.menu(HTTPS, "en"));
		assertThat(BotMenu.answer(new Tap(Action.LANGUAGE, "en"), HTTPS, List.of()).markup())
				.isEqualTo(BotMenu.menu(HTTPS, "km"));

		Answer owners = BotMenu.answer(new Tap(Action.OWNERS, "en"), HTTP, List.of());
		assertThat(owners.html()).isTrue();
		assertThat(owners.markup()).isNull();
		assertThat(owners.text()).endsWith("🧑‍💼 Owner dashboard: " + HTTP + "/en/owner\n📝 Register your restaurant: "
				+ HTTP + "/en/register");
		Answer help = BotMenu.answer(new Tap(Action.HELP, "km"), HTTP, List.of());
		assertThat(help.markup()).isNull();
		assertThat(help.text()).startsWith("📚 <b>របៀបកក់តុ</b>").endsWith(BotMenu.OPEN_IN_BROWSER + ": " + HTTP + "/km");

		for (Answer a : List.of(owners, help, BotMenu.answer(new Tap(Action.OWNERS, "km"), HTTPS, List.of()),
				BotMenu.answer(new Tap(Action.HELP, "en"), HTTPS, List.of()))) {
			assertThat(a.text().replaceAll("</?b>", "")).doesNotContain("<", ">");
			assertThat(a.text().split("<b>", -1).length).isEqualTo(a.text().split("</b>", -1).length);
		}

		Answer hint = BotMenu.hint(HTTPS, "km");
		assertThat(hint.text()).isEqualTo("Choose from the menu below. · សូមជ្រើសរើសពីម៉ឺនុយខាងក្រោម។");
		assertThat(hint.markup()).isEqualTo(BotMenu.menu(HTTPS, "km"));
	}
}
