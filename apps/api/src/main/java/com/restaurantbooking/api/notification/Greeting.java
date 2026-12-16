package com.restaurantbooking.api.notification;

import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The bot's answer to a {@code /start} or {@code /help} without a link code (FR-037, SPEC-012 §2.2). Telegram accepts
 * Mini App buttons only with an {@code https} address; otherwise the addresses are written in the text (§9.1 #4).
 *
 * @param keyboard inline keyboard rows for {@code reply_markup}, or null for none
 */
public record Greeting(String text, List<List<Map<String, Object>>> keyboard) {

	static final String WELCOME = """
			Welcome to Restaurant Booking! Find a restaurant and book a table in a few taps.
			សូមស្វាគមន៍មកកាន់ កក់តុអាហារ! ស្វែងរកភោជនីយដ្ឋាន ហើយកក់តុបានក្នុងពេលប៉ុន្មានវិនាទី។

			Restaurant owners: connect a chat for booking alerts from your dashboard.
			ម្ចាស់ភោជនីយដ្ឋាន៖ ភ្ជាប់ការជជែកសម្រាប់ការជូនដំណឹងអំពីការកក់ពីផ្ទាំងគ្រប់គ្រងរបស់អ្នក។""";

	static final String BOOK_EN = "Book a table";
	static final String BOOK_KM = "ស្វែងរក និងកក់តុ";
	static final String OPEN_IN_BROWSER = "Open in browser · បើកក្នុងកម្មវិធីរុករក";

	/**
	 * @param base the site's public address without a trailing slash
	 * @param languageCode the language Telegram reports for the person, or null; read here only, never stored
	 */
	public static Greeting of(String base, String languageCode) {
		String lang = language(languageCode);
		boolean km = "km".equals(lang);
		String restaurants = km ? "ភោជនីយដ្ឋាន" : "Restaurants";
		String reservations = km ? "ការកក់របស់ខ្ញុំ" : "My reservations";
		String home = base + "/" + lang;
		if (!base.startsWith("https://")) {
			return new Greeting(WELCOME + "\n\n" + BOOK_EN + ": " + base + "/en\n" + BOOK_KM + ": " + base + "/km\n"
					+ restaurants + ": " + home + "/restaurants\n" + reservations + ": " + home + "/account/reservations",
					null);
		}
		return new Greeting(WELCOME, List.of(
				List.of(miniApp(BOOK_EN, base + "/en"), miniApp(BOOK_KM, base + "/km")),
				List.of(miniApp(restaurants, home + "/restaurants"), miniApp(reservations, home + "/account/reservations")),
				List.of(Map.of("text", OPEN_IN_BROWSER, "url", home))));
	}

	/** {@code km} for Khmer ({@code km}, {@code km-KH}), otherwise {@code en} (SPEC-012 §2.3). */
	static String language(String languageCode) {
		if (languageCode == null) {
			return "en";
		}
		String code = languageCode.strip().toLowerCase(Locale.ROOT);
		return code.equals("km") || code.startsWith("km-") ? "km" : "en";
	}

	private static Map<String, Object> miniApp(String text, String url) {
		return Map.of("text", text, "web_app", Map.of("url", url));
	}
}
