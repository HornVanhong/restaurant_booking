package com.restaurantbooking.api.notification;

import java.util.Locale;
import java.util.Map;

/**
 * The bot's answer to a {@code /start} or {@code /help} without a link code (FR-037, SPEC-012 §2.2). With an
 * {@code https} address it is a photo card: the platform's welcome banner and an HTML caption, carrying the menu of
 * {@link BotMenu} (SPEC-013 §2.2). Telegram accepts Mini App buttons only with {@code https}; otherwise it is an HTML
 * message with the addresses written out and a menu of plain buttons (§9.1 #4).
 *
 * @param photoUrl the picture to send with {@code sendPhoto}, or null for a text message
 * @param html the caption or message, in Telegram's HTML parse mode; also the text sent if the picture fails
 * @param markup the {@code reply_markup}: the menu in the person's language
 */
public record Greeting(String photoUrl, String html, Map<String, Object> markup) {

	/** Telegram allows 1024 characters of caption after HTML tags are removed. */
	static final int MAX_CAPTION = 1024;

	static final String PHOTO_PATH = "/images/telegram-welcome.jpg";

	static final String WELCOME = """
			👋 <b>Welcome to Restaurant Booking!</b>
			Find a restaurant and book a table in a few taps.

			👋 <b>សូមស្វាគមន៍មកកាន់ កក់តុអាហារ!</b>
			ស្វែងរកភោជនីយដ្ឋាន ហើយកក់តុបានក្នុងពេលប៉ុន្មានវិនាទី។

			🍽️ Browse restaurants · មើលភោជនីយដ្ឋាន
			📅 Book a table, confirmed at once · កក់តុ ហើយបានបញ្ជាក់ភ្លាមៗ
			🔔 See your reservations · មើលការកក់របស់អ្នក

			👨‍🍳 <i>Restaurant owners: connect a chat for booking alerts from your dashboard.</i>
			<i>ម្ចាស់ភោជនីយដ្ឋាន៖ ភ្ជាប់ការជជែកសម្រាប់ការជូនដំណឹងអំពីការកក់ពីផ្ទាំងគ្រប់គ្រងរបស់អ្នក។</i>""";

	static final String BOOK_EN = "🍽️ Book a table";
	static final String BOOK_KM = "🇰🇭 ស្វែងរក និងកក់តុ";

	/**
	 * @param base the site's public address without a trailing slash
	 * @param languageCode the language Telegram reports for the person, or null; read here only, never stored
	 */
	public static Greeting of(String base, String languageCode) {
		String lang = language(languageCode);
		String restaurants = BotMenu.label(BotMenu.Action.RESTAURANTS, lang);
		String reservations = BotMenu.label(BotMenu.Action.RESERVATIONS, lang);
		String home = base + "/" + lang;
		Map<String, Object> menu = BotMenu.menu(base, lang);
		if (!base.startsWith("https://")) {
			return new Greeting(null, WELCOME + "\n\n" + line(BOOK_EN, base + "/en") + line(BOOK_KM, base + "/km")
					+ line(restaurants, home + "/restaurants") + line(reservations, home + "/account/reservations").strip(),
					menu);
		}
		return new Greeting(base + PHOTO_PATH, WELCOME, menu);
	}

	/** {@code km} for Khmer ({@code km}, {@code km-KH}), otherwise {@code en} (SPEC-012 §2.3). */
	static String language(String languageCode) {
		if (languageCode == null) {
			return "en";
		}
		String code = languageCode.strip().toLowerCase(Locale.ROOT);
		return code.equals("km") || code.startsWith("km-") ? "km" : "en";
	}

	/** The characters Telegram's HTML mode needs escaped. */
	static String escape(String text) {
		return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
	}

	/** The visible text of an HTML message: what Telegram counts against {@link #MAX_CAPTION}. */
	static String visible(String html) {
		return html.replaceAll("<[^>]+>", "").replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&");
	}

	private static String line(String label, String url) {
		return escape(label) + ": " + escape(url) + "\n";
	}
}
