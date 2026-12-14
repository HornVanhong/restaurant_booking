package com.restaurantbooking.api.common.web;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/** Platform-wide date filters use Cambodia days (SPEC-006 §2.9). */
public final class PlatformTime {

	public static final ZoneId ZONE = ZoneId.of("Asia/Phnom_Penh");

	private PlatformTime() {
	}

	/** The first instant of the day, or {@code null} for no date. */
	public static Instant startOf(LocalDate date) {
		return date == null ? null : date.atStartOfDay(ZONE).toInstant();
	}

	/** The first instant after the day, or {@code null} for no date. */
	public static Instant endOf(LocalDate date) {
		return date == null ? null : startOf(date.plusDays(1));
	}
}
