package com.restaurantbooking.api.notification;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.Locale;
import java.util.UUID;

/**
 * Text of alerts and bot replies, in {@code en} and {@code km} (FR-016, FR-Q-016; SPEC-011 §2.5). Plain text, no
 * formatting (restaurant and guest names are user input); an icon starts the alert's first line. Khmer dates are built from the same CLDR names as the web (apps/web/src/lib/i18n/format.ts), with Latin
 * digits. Never the guest's phone, notes or a cancellation reason.
 */
public final class AlertMessages {

	static final int MAX_FIRST_NAME = 30;

	private static final String[] KM_MONTHS = { "មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា",
			"កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ" };
	/** Monday first. */
	private static final String[] KM_WEEKDAYS = { "ចន្ទ", "អង្គារ", "ពុធ", "ព្រហស្បតិ៍", "សុក្រ", "សៅរ៍", "អាទិត្យ" };
	private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

	private AlertMessages() {
	}

	public record Booking(UUID restaurantId, String restaurantName, Instant startsAt, String timeZone, int partySize,
			String reference, String guestName) {
	}

	public static String alert(String locale, AlertEvent event, Booking b, String publicWebUrl) {
		boolean km = "km".equals(locale);
		ZonedDateTime start = b.startsAt().atZone(ZoneId.of(b.timeZone()));
		String heading = switch (event) {
			case CREATED -> km ? "🔔 ការកក់ថ្មី" : "🔔 New booking";
			case CANCELLED_BY_CUSTOMER -> km ? "❌ ភ្ញៀវបានបោះបង់ការកក់" : "❌ Cancelled by the guest";
			case CANCELLED_BY_ADMIN -> km ? "❌ វេទិកាបានបោះបង់ការកក់" : "❌ Cancelled by the platform";
		};
		String people = km ? b.partySize() + " នាក់" : b.partySize() + (b.partySize() == 1 ? " person" : " people");
		String link = publicWebUrl.replaceAll("/+$", "") + "/" + (km ? "km" : "en") + "/owner/restaurants/"
				+ b.restaurantId() + "/reservations?date=" + start.toLocalDate();
		return heading + " · " + b.restaurantName() + "\n"
				+ date(start, km) + ", " + start.format(TIME) + "\n"
				+ people + " · " + firstName(b.guestName()) + "\n"
				+ (km ? "លេខកូដយោង " : "Reference ") + b.reference() + "\n"
				+ link;
	}

	/** The first word of the name as stored, at most 30 characters (SPEC-011 §9.1 #5). */
	static String firstName(String guestName) {
		String first = guestName == null ? "" : guestName.strip().split("\\s+", 2)[0];
		return first.codePointCount(0, first.length()) <= MAX_FIRST_NAME ? first
				: first.substring(0, first.offsetByCodePoints(0, MAX_FIRST_NAME));
	}

	static String date(ZonedDateTime start, boolean km) {
		if (km) {
			return KM_WEEKDAYS[start.getDayOfWeek().getValue() - 1] + " " + start.getDayOfMonth() + " "
					+ KM_MONTHS[start.getMonthValue() - 1] + " " + start.getYear();
		}
		return start.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.UK) + " " + start.getDayOfMonth() + " "
				+ start.getMonth().getDisplayName(TextStyle.FULL, Locale.UK) + " " + start.getYear();
	}

	// --- bot replies while linking (SPEC-011 §2.3) ---

	static String linked(String locale, String restaurant) {
		return "km".equals(locale) ? "បានភ្ជាប់ជាមួយ " + restaurant + "។ ការជូនដំណឹងអំពីការកក់នឹងបង្ហាញនៅទីនេះ។"
				: "Connected to " + restaurant + ". Booking alerts will appear here.";
	}

	static String alreadyLinked(String locale, String restaurant) {
		return "km".equals(locale) ? "ការជជែកនេះបានភ្ជាប់ជាមួយ " + restaurant + " រួចហើយ។"
				: "This chat is already connected to " + restaurant + ".";
	}

	static String limitReached(String locale, String restaurant, int max) {
		return "km".equals(locale)
				? restaurant + " មានការជជែកដែលបានភ្ជាប់ " + max + " រួចហើយ។ សូមដកមួយចេញក្នុងផ្ទាំងគ្រប់គ្រងជាមុនសិន។"
				: restaurant + " already has " + max + " connected chats. Remove one in the dashboard first.";
	}

	/** The sender of an invalid code is unknown, so both languages. */
	static String invalidCode() {
		return "This code is not valid. Create a new one in the dashboard.\n"
				+ "លេខកូដនេះមិនត្រឹមត្រូវទេ។ សូមបង្កើតលេខកូដថ្មីក្នុងផ្ទាំងគ្រប់គ្រង។";
	}
}
