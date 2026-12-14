package com.restaurantbooking.api.booking.domain;

import java.security.SecureRandom;
import java.util.regex.Pattern;

/** Human-readable reservation reference: 8 random Crockford base-32 characters (SPEC-003 §2.6). */
public final class ReservationReference {

	static final String ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

	public static final Pattern FORMAT = Pattern.compile("^[0-9A-HJKMNP-TV-Z]{8}$");

	private static final SecureRandom RANDOM = new SecureRandom();

	private ReservationReference() {
	}

	public static String next() {
		char[] chars = new char[8];
		for (int i = 0; i < chars.length; i++) {
			chars[i] = ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length()));
		}
		return new String(chars);
	}
}
