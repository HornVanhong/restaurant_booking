package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

/** The greeting's picture, text and buttons: FR-037; SPEC-012 §2.2, §2.3 (TC-264). */
class GreetingTest {

	@SuppressWarnings("unchecked")
	private static String webApp(Map<String, Object> button) {
		return ((Map<String, Object>) button.get("web_app")).get("url").toString();
	}

	@Test // TC-264
	void anHttpsAddressGivesAPhotoCardWithMiniAppButtonsAndOneBrowserLink() {
		Greeting g = Greeting.of("https://example.com", null);

		assertThat(g.photoUrl()).isEqualTo("https://example.com/images/hero-palace.jpg");
		assertThat(g.html()).isEqualTo(Greeting.WELCOME);
		List<List<Map<String, Object>>> rows = g.keyboard();
		assertThat(rows).hasSize(3);
		assertThat(rows.get(0)).extracting(b -> b.get("text")).containsExactly("🍽️ Book a table", "🇰🇭 ស្វែងរក និងកក់តុ");
		assertThat(rows.get(0)).extracting(GreetingTest::webApp)
				.containsExactly("https://example.com/en", "https://example.com/km");
		assertThat(rows.get(1)).extracting(b -> b.get("text")).containsExactly("🔍 Restaurants", "📅 My reservations");
		assertThat(rows.get(1)).extracting(GreetingTest::webApp)
				.containsExactly("https://example.com/en/restaurants", "https://example.com/en/account/reservations");
		assertThat(rows.get(2)).singleElement().satisfies(b -> {
			assertThat(b).containsEntry("url", "https://example.com/en").doesNotContainKey("web_app");
			assertThat(b.get("text")).isEqualTo("🌐 Open in browser · បើកក្នុងកម្មវិធីរុករក");
		});
		rows.stream().flatMap(List::stream)
				.map(b -> b.containsKey("url") ? b.get("url").toString() : webApp(b))
				.forEach(url -> assertThat(url.substring("https://".length())).doesNotContain("//"));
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
	void aKhmerSpeakerGetsKhmerShortcuts() {
		List<List<Map<String, Object>>> rows = Greeting.of("https://example.com", "km").keyboard();

		assertThat(rows.get(0)).extracting(GreetingTest::webApp)
				.containsExactly("https://example.com/en", "https://example.com/km");
		assertThat(rows.get(1)).extracting(b -> b.get("text")).containsExactly("🔍 ភោជនីយដ្ឋាន", "📅 ការកក់របស់ខ្ញុំ");
		assertThat(rows.get(1)).extracting(GreetingTest::webApp)
				.containsExactly("https://example.com/km/restaurants", "https://example.com/km/account/reservations");
		assertThat(rows.get(2).getFirst()).containsEntry("url", "https://example.com/km");
	}

	@Test // TC-264
	void aNonHttpsAddressGivesTextWithTheAddressesAndNoPictureOrButtons() {
		Greeting g = Greeting.of("http://localhost:3000", "en-US");

		assertThat(g.photoUrl()).isNull();
		assertThat(g.keyboard()).isNull();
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
