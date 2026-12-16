package com.restaurantbooking.api.notification;

import java.text.Collator;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * The menu under the message field of a private chat and the bot's answers to it (FR-038, SPEC-013). Nothing here is
 * stored: the menu's language is told by the label tapped (§2.3).
 */
public final class BotMenu {

	public enum Action {
		BOOK, RESTAURANTS, RESERVATIONS, CUISINES, OWNERS, LANGUAGE, HELP
	}

	/** A label tapped, and the language it is written in. */
	public record Tap(Action action, String lang) {
	}

	/** One answer: text (HTML or plain) and {@code reply_markup}, or null for none. */
	public record Answer(String text, boolean html, Map<String, Object> markup) {
	}

	/** A cuisine that at least one public restaurant has. */
	public record Cuisine(String slug, String nameEn, String nameKm) {

		String name(String lang) {
			return "km".equals(lang) ? nameKm : nameEn;
		}
	}

	static final int MAX_CUISINES = 20;
	static final String HINT = "Choose from the menu below. · សូមជ្រើសរើសពីម៉ឺនុយខាងក្រោម។";
	static final String OPEN_IN_BROWSER = "🌐 Open in browser · បើកក្នុងកម្មវិធីរុករក";

	private static final Map<Action, String> EN = labels("🍽️ Book a table", "🔍 Restaurants", "📅 My reservations",
			"🍜 Cuisines", "👨‍🍳 For owners", "🌐 Language", "📚 Help & guide");
	private static final Map<Action, String> KM = labels("🍽️ កក់តុអាហារ", "🔍 ស្វែងរកហាង", "📅 ការកក់របស់ខ្ញុំ",
			"🍜 ប្រភេទម្ហូប", "👨‍🍳 សម្រាប់ម្ចាស់ហាង", "🌐 ផ្លាស់ប្តូរភាសា", "📚 ការណែនាំ & ជំនួយ");
	private static final Map<String, Tap> TAPS = new HashMap<>();

	static {
		EN.forEach((action, label) -> TAPS.put(label, new Tap(action, "en")));
		KM.forEach((action, label) -> TAPS.put(label, new Tap(action, "km")));
	}

	private BotMenu() {
	}

	public static String label(Action action, String lang) {
		return ("km".equals(lang) ? KM : EN).get(action);
	}

	/** The label this text is, after trimming spaces. */
	public static Optional<Tap> tap(String text) {
		return Optional.ofNullable(TAPS.get(text.strip()));
	}

	/** The site page a site shortcut opens, without the base address. */
	static String path(Action action, String lang) {
		return switch (action) {
			case BOOK -> "/" + lang;
			case RESTAURANTS -> "/" + lang + "/restaurants";
			case RESERVATIONS -> "/" + lang + "/account/reservations";
			default -> throw new IllegalArgumentException(action.name());
		};
	}

	static boolean isSite(Action action) {
		return action == Action.BOOK || action == Action.RESTAURANTS || action == Action.RESERVATIONS;
	}

	/** The reply keyboard of §2.1: rows of 2, 2, 2, 1; Mini App buttons only with {@code https}. */
	public static Map<String, Object> menu(String base, String lang) {
		boolean https = base.startsWith("https://");
		List<List<Map<String, Object>>> rows = new ArrayList<>();
		List<Action> order = List.of(Action.values());
		for (int i = 0; i < order.size(); i += 2) {
			List<Map<String, Object>> row = new ArrayList<>();
			for (Action action : order.subList(i, Math.min(i + 2, order.size()))) {
				row.add(https && isSite(action)
						? Map.of("text", label(action, lang), "web_app", Map.of("url", base + path(action, lang)))
						: Map.of("text", label(action, lang)));
			}
			rows.add(row);
		}
		Map<String, Object> markup = new LinkedHashMap<>();
		markup.put("keyboard", rows);
		markup.put("resize_keyboard", true);
		markup.put("is_persistent", true);
		markup.put("input_field_placeholder", "km".equals(lang) ? "ជ្រើសរើសពីម៉ឺនុយ" : "Choose from the menu");
		return markup;
	}

	/** The answer to a tapped label; cuisines only for {@link Action#CUISINES}. */
	public static Answer answer(Tap tap, String base, List<Cuisine> cuisines) {
		String lang = tap.lang();
		return switch (tap.action()) {
			case BOOK, RESTAURANTS, RESERVATIONS ->
					new Answer(label(tap.action(), lang) + ": " + base + path(tap.action(), lang), false, null);
			case CUISINES -> cuisines(base, lang, cuisines);
			case OWNERS -> owners(base, lang);
			case LANGUAGE -> {
				String other = "km".equals(lang) ? "en" : "km";
				yield new Answer("km".equals(other) ? "🌐 ម៉ឺនុយ៖ ខ្មែរ" : "🌐 Menu: English", false, menu(base, other));
			}
			case HELP -> help(base, lang);
		};
	}

	/** For other text in a private chat (§2.6). */
	public static Answer hint(String base, String lang) {
		return new Answer(HINT, false, menu(base, lang));
	}

	static Answer cuisines(String base, String lang, List<Cuisine> all) {
		boolean km = "km".equals(lang);
		Collator collator = Collator.getInstance(km ? Locale.forLanguageTag("km") : Locale.ENGLISH);
		List<Cuisine> sorted = all.stream().sorted(Comparator.comparing((Cuisine c) -> c.name(lang), collator)).toList();
		List<Cuisine> shown = sorted.subList(0, Math.min(MAX_CUISINES, sorted.size()));
		String restaurants = base + "/" + lang + "/restaurants";
		String lastLabel = sorted.size() > MAX_CUISINES
				? (km ? "🔍 មើលប្រភេទម្ហូបទាំង " + sorted.size() : "🔍 See all " + sorted.size() + " cuisines")
				: (km ? "🔍 ភោជនីយដ្ឋានទាំងអស់" : "🔍 All restaurants");
		String heading = sorted.isEmpty() ? (km ? "🍜 មិនទាន់មានប្រភេទម្ហូបនៅឡើយទេ។" : "🍜 No cuisines yet.")
				: (km ? "🍜 ប្រភេទម្ហូបនៅលើ កក់តុអាហារ៖ " : "🍜 Cuisines on Restaurant Booking: ") + sorted.size();
		if (!base.startsWith("https://")) {
			StringBuilder text = new StringBuilder(heading).append("\n");
			shown.forEach(c -> text.append("\n").append(c.name(lang)).append(": ").append(restaurants)
					.append("?cuisine=").append(c.slug()));
			text.append("\n").append(lastLabel).append(": ").append(restaurants);
			return new Answer(text.toString(), false, null);
		}
		List<List<Map<String, Object>>> rows = new ArrayList<>();
		for (int i = 0; i < shown.size(); i += 2) {
			rows.add(shown.subList(i, Math.min(i + 2, shown.size())).stream()
					.map(c -> miniApp(c.name(lang), restaurants + "?cuisine=" + c.slug())).toList());
		}
		rows.add(List.of(miniApp(lastLabel, restaurants)));
		return new Answer(heading, false, Map.of("inline_keyboard", rows));
	}

	static Answer owners(String base, String lang) {
		boolean km = "km".equals(lang);
		String text = km ? """
				👨‍🍳 <b>សម្រាប់ម្ចាស់ភោជនីយដ្ឋាន</b>

				1. បង្កើតគណនី ហើយជ្រើស <b>ខ្ញុំជាម្ចាស់ភោជនីយដ្ឋាន</b>។ វេទិកាពិនិត្យភោជនីយដ្ឋានរបស់អ្នក មុនពេលភ្ញៀវអាចកក់បាន។
				2. គ្រប់គ្រងតុ ម៉ោងបើក និងការកក់ ក្នុងផ្ទាំងគ្រប់គ្រង។
				3. ដើម្បីទទួលការជូនដំណឹងអំពីការកក់នៅទីនេះ៖ បើកភោជនីយដ្ឋានរបស់អ្នកក្នុងផ្ទាំងគ្រប់គ្រង → <b>ការជូនដំណឹង Telegram</b> → <b>ភ្ជាប់ការជជែក Telegram</b>។""" : """
				👨‍🍳 <b>For restaurant owners</b>

				1. Create an account and choose <b>I own a restaurant</b>. The platform reviews your restaurant before guests can book.
				2. Manage tables, opening hours and bookings in the dashboard.
				3. To get booking alerts here: open your restaurant in the dashboard → <b>Telegram alerts</b> → <b>Connect a Telegram chat</b>.""";
		String dashboard = km ? "🧑‍💼 ផ្ទាំងគ្រប់គ្រង" : "🧑‍💼 Owner dashboard";
		String register = km ? "📝 ចុះឈ្មោះភោជនីយដ្ឋាន" : "📝 Register your restaurant";
		String home = base + "/" + lang;
		if (!base.startsWith("https://")) {
			return new Answer(text + "\n\n" + line(dashboard, home + "/owner") + "\n" + line(register, home + "/register"),
					true, null);
		}
		return new Answer(text, true, Map.of("inline_keyboard",
				List.of(List.of(miniApp(dashboard, home + "/owner"), miniApp(register, home + "/register")))));
	}

	static Answer help(String base, String lang) {
		boolean km = "km".equals(lang);
		String text = km ? """
				📚 <b>របៀបកក់តុ</b>

				1. 🔍 ជ្រើសរើសភោជនីយដ្ឋាន។
				2. 📅 ជ្រើសថ្ងៃ ម៉ោង និងចំនួនមនុស្ស។
				3. 🔐 ចូលគណនី ឬបង្កើតគណនី។ តុរបស់អ្នកត្រូវបានបញ្ជាក់ភ្លាមៗ។
				4. 📅 មើល ឬបោះបង់វានៅក្នុង <b>ការកក់របស់ខ្ញុំ</b>។

				🌐 ចុច <b>ផ្លាស់ប្តូរភាសា</b> ដើម្បីប្តូរម៉ឺនុយរវាងខ្មែរ និងអង់គ្លេស។
				នៅក្នុង Telegram Web ទំព័រក្នុងកម្មវិធីនៅទទេ៖ សូមប្រើ <b>បើកក្នុងកម្មវិធីរុករក</b>។""" : """
				📚 <b>How to book a table</b>

				1. 🔍 Choose a restaurant.
				2. 📅 Pick the date, time and party size.
				3. 🔐 Sign in or create an account. Your table is confirmed at once.
				4. 📅 See or cancel it in <b>My reservations</b>.

				🌐 Tap <b>Language</b> to switch the menu between English and Khmer.
				In Telegram Web the in-app page stays empty: use <b>Open in browser</b>.""";
		String home = base + "/" + lang;
		if (!base.startsWith("https://")) {
			return new Answer(text + "\n\n" + line(OPEN_IN_BROWSER, home), true, null);
		}
		return new Answer(text, true, Map.of("inline_keyboard", List.of(List.of(Map.of("text", OPEN_IN_BROWSER, "url", home)))));
	}

	private static String line(String label, String url) {
		return Greeting.escape(label) + ": " + Greeting.escape(url);
	}

	private static Map<String, Object> miniApp(String text, String url) {
		return Map.of("text", text, "web_app", Map.of("url", url));
	}

	private static Map<Action, String> labels(String... texts) {
		Map<Action, String> map = new LinkedHashMap<>();
		for (Action action : Action.values()) {
			map.put(action, texts[action.ordinal()]);
		}
		return map;
	}
}
