package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** The greeting's picture, text and menu: FR-037 (CR-007); SPEC-012 §2.2, §2.3 with SPEC-013 §2.2 (TC-264). */
class GreetingTest {

	@Test // TC-264
	void anHttpsAddressGivesAPhotoCardCarryingTheMenu() {
		Greeting g = Greeting.of("https://example.com", null);

		assertThat(g.photoUrl()).isEqualTo("https://example.com/images/telegram-welcome.jpg");
		assertThat(g.html()).isEqualTo(Greeting.WELCOME);
		assertThat(g.markup()).isEqualTo(BotMenu.menu("https://example.com", "en"));
		assertThat(Greeting.of("https://example.com", "km-KH").markup()).isEqualTo(BotMenu.menu("https://example.com", "km"));
	}

	@Test // TC-264
	void theCaptionIsWellFormedHtmlWithinTelegramsLimit() {
		String html = Greeting.WELCOME;
		assertThat(html).contains("<b>Welcome to Restaurant Booking!</b>", "<b>សូមស្វាគមន៍មកកាន់ កក់តុអាហារ!</b>",
				"<i>Restaurant owners: connect a chat for booking alerts from your dashboard.</i>");
		// Only <b> and <i>, each closed; no bare & or < outside tags.
		assertThat(html.replaceAll("</?[bi]>", "")).doesNotContain("<", ">", "&");
		for (String tag : new String[] { "b", "i" }) {
			assertThat(count(html, "<" + tag + ">")).isEqualTo(count(html, "</" + tag + ">")).isPositive();
		}
		String visible = Greeting.visible(html);
		// Telegram counts UTF-16 code units.
		assertThat(visible.length()).isLessThanOrEqualTo(Greeting.MAX_CAPTION);
		assertThat(visible).startsWith("👋 Welcome to Restaurant Booking!\n").doesNotContain("<b>");
	}

	@Test // TC-264
	void aNonHttpsAddressGivesTextWithTheAddressesAndAPlainMenu() {
		Greeting g = Greeting.of("http://localhost:3000", "en-US");

		assertThat(g.photoUrl()).isNull();
		assertThat(g.markup()).isEqualTo(BotMenu.menu("http://localhost:3000", "en"));
		assertThat(g.html()).startsWith(Greeting.WELCOME + "\n\n").endsWith("""
				🍽️ Book a table: http://localhost:3000/en
				🇰🇭 ស្វែងរក និងកក់តុ: http://localhost:3000/km
				🔍 Restaurants: http://localhost:3000/en/restaurants
				📅 My reservations: http://localhost:3000/en/account/reservations""");
	}

	@Test // TC-264
	void addressesAreEscapedForHtml() {
		assertThat(Greeting.of("http://a.test/x?a=1&b=<2>", null).html())
				.contains("http://a.test/x?a=1&amp;b=&lt;2&gt;/en").doesNotContain("&b=<");
		assertThat(Greeting.escape("a & <b>")).isEqualTo("a &amp; &lt;b&gt;");
	}

	@Test // TC-264, SPEC-012 §2.3
	void theLanguageIsKhmerOnlyForKhmer() {
		assertThat(Greeting.language(null)).isEqualTo("en");
		assertThat(Greeting.language("km")).isEqualTo("km");
		assertThat(Greeting.language("km-KH")).isEqualTo("km");
		assertThat(Greeting.language("KM")).isEqualTo("km");
		assertThat(Greeting.language("en-US")).isEqualTo("en");
		assertThat(Greeting.language("fr")).isEqualTo("en");
		assertThat(Greeting.language("kmr")).isEqualTo("en");
	}

	private static int count(String text, String part) {
		return text.split(java.util.regex.Pattern.quote(part), -1).length - 1;
	}
}
