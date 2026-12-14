package com.restaurantbooking.api.identity.domain;

import java.util.Locale;
import java.util.regex.Pattern;

/** Email identifier rules (SPEC-001 §2.3). The database stores only normalized addresses. */
public final class EmailAddress {

	public static final int MAX_LENGTH = 254;
	public static final String MESSAGE = "must be a valid email address";

	// Deliberately simple: one @, no whitespace, a dot in the domain, no leading/trailing dot in the domain.
	private static final Pattern SHAPE = Pattern.compile("^[^@\\s]+@[^@\\s.]+(\\.[^@\\s.]+)+$");

	private EmailAddress() {
	}

	public static String normalize(String raw) {
		return raw == null ? null : raw.strip().toLowerCase(Locale.ROOT);
	}

	public static boolean isValid(String raw) {
		String email = normalize(raw);
		return email != null && email.length() <= MAX_LENGTH && SHAPE.matcher(email).matches();
	}
}
