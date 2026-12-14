package com.restaurantbooking.api.restaurant.domain;

import java.util.Arrays;
import java.util.Optional;

/** Cambodia's 25 provinces by ISO 3166-2:KH code (D-014). Khmer names come from the Phase 5 web catalogs. */
public enum Province {
	KH_1("Banteay Meanchey"), KH_2("Battambang"), KH_3("Kampong Cham"), KH_4("Kampong Chhnang"),
	KH_5("Kampong Speu"), KH_6("Kampong Thom"), KH_7("Kampot"), KH_8("Kandal"), KH_9("Koh Kong"),
	KH_10("Kratie"), KH_11("Mondulkiri"), KH_12("Phnom Penh"), KH_13("Preah Vihear"), KH_14("Prey Veng"),
	KH_15("Pursat"), KH_16("Ratanakiri"), KH_17("Siem Reap"), KH_18("Preah Sihanouk"), KH_19("Stung Treng"),
	KH_20("Svay Rieng"), KH_21("Takeo"), KH_22("Oddar Meanchey"), KH_23("Kep"), KH_24("Pailin"),
	KH_25("Tbong Khmum");

	private final String englishName;

	Province(String englishName) {
		this.englishName = englishName;
	}

	/** The ISO code, for example {@code KH-12}. */
	public String code() {
		return name().replace('_', '-');
	}

	public String englishName() {
		return englishName;
	}

	/** Exact, case-sensitive match on the ISO code. */
	public static Optional<Province> fromCode(String code) {
		return Arrays.stream(values()).filter(p -> p.code().equals(code)).findFirst();
	}
}
