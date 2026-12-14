package com.restaurantbooking.api.restaurant.domain;

import java.util.Collection;
import java.util.Locale;
import java.util.regex.Pattern;

/** URL slugs for restaurants and cuisines (SPEC-002 §2.4). */
public final class Slugs {

	public static final Pattern FORMAT = Pattern.compile("^[a-z0-9]+(-[a-z0-9]+)*$");
	public static final int MIN = 3;
	public static final int MAX = 80;

	private Slugs() {
	}

	/** ASCII letters and digits are kept; every other run of characters becomes one hyphen. */
	public static String from(String text, String fallback) {
		String slug = text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
		if (slug.length() > MAX - 4) {
			slug = slug.substring(0, MAX - 4).replaceAll("-+$", "");
		}
		return slug.length() < MIN ? fallback : slug;
	}

	public static boolean isValid(String slug) {
		return slug.length() >= MIN && slug.length() <= MAX && FORMAT.matcher(slug).matches();
	}

	/** {@code base} if free, otherwise the first free {@code base-2}, {@code base-3}, … */
	public static String firstFree(String base, Collection<String> taken) {
		if (!taken.contains(base)) {
			return base;
		}
		for (int n = 2;; n++) {
			String candidate = base + "-" + n;
			if (!taken.contains(candidate)) {
				return candidate;
			}
		}
	}
}
