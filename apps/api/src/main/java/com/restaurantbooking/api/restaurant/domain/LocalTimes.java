package com.restaurantbooking.api.restaurant.domain;

import java.time.LocalTime;
import java.util.regex.Pattern;

/** Strict {@code HH:mm} local times for opening hours. */
public final class LocalTimes {

	private static final Pattern FORMAT = Pattern.compile("^([01][0-9]|2[0-3]):[0-5][0-9]$");

	private LocalTimes() {
	}

	/** Returns {@code null} if the text is not exactly {@code HH:mm}. */
	public static LocalTime parse(String text) {
		return text != null && FORMAT.matcher(text).matches() ? LocalTime.parse(text) : null;
	}

	public static String format(LocalTime time) {
		return String.format("%02d:%02d", time.getHour(), time.getMinute());
	}
}
