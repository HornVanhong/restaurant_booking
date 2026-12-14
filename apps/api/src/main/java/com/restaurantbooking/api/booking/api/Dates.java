package com.restaurantbooking.api.booking.api;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;

import com.restaurantbooking.api.common.web.QueryParams;

/** Strict {@code YYYY-MM-DD} query parameters: {@code 2027-02-30} is an error, not 2027-02-28. */
final class Dates {

	private static final DateTimeFormatter STRICT = DateTimeFormatter.ofPattern("uuuu-MM-dd")
			.withResolverStyle(ResolverStyle.STRICT);

	private Dates() {
	}

	static LocalDate parse(QueryParams params, String name) {
		String text = params.string(name);
		if (text == null) {
			return null;
		}
		try {
			return LocalDate.parse(text, STRICT);
		}
		catch (DateTimeParseException ex) {
			params.error(name, "must be a date in the form YYYY-MM-DD");
			return null;
		}
	}
}
