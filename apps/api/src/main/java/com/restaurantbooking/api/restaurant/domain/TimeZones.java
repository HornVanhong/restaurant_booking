package com.restaurantbooking.api.restaurant.domain;

import java.time.ZoneId;

/** Restaurant time zones must be IANA region ids such as {@code Asia/Phnom_Penh} (SPEC-002 §2.4, NFR-003). */
public final class TimeZones {

	public static final String DEFAULT = "Asia/Phnom_Penh";

	private TimeZones() {
	}

	public static boolean isRegionId(String zone) {
		return zone != null && zone.contains("/") && !zone.startsWith("Etc/") && !zone.startsWith("SystemV/")
				&& ZoneId.getAvailableZoneIds().contains(zone);
	}
}
