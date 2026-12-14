package com.restaurantbooking.api.restaurant.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** TC-058: slug generation and time-zone validation (SPEC-002 §2.4). */
class SlugsAndTimeZonesTest {

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = { "Sovann Kitchen|sovann-kitchen", "  Café & Bar #1 !|caf-bar-1",
			"Malis--Restaurant|malis-restaurant", "ម្ហូបខ្មែរ|restaurant", "AB|restaurant", "Kampot Pepper 2027|kampot-pepper-2027" })
	void generatesSlugs(String name, String slug) {
		assertThat(Slugs.from(name, "restaurant")).isEqualTo(slug);
	}

	@Test
	void longNamesAreCutToLeaveRoomForASuffix() {
		String slug = Slugs.from("a".repeat(200), "restaurant");
		assertThat(slug).hasSize(Slugs.MAX - 4);
		assertThat(Slugs.isValid(slug + "-999")).isTrue();
	}

	@Test
	void collisionsGetTheFirstFreeNumber() {
		assertThat(Slugs.firstFree("sovann", List.of())).isEqualTo("sovann");
		assertThat(Slugs.firstFree("sovann", List.of("sovann", "sovann-2", "sovann-4"))).isEqualTo("sovann-3");
	}

	@ParameterizedTest
	@ValueSource(strings = { "ab", "-abc", "abc-", "a--bc", "Abc", "ab c", "abc_d" })
	void rejectsInvalidSlugs(String slug) {
		assertThat(Slugs.isValid(slug)).isFalse();
	}

	@ParameterizedTest
	@ValueSource(strings = { "Asia/Phnom_Penh", "Asia/Bangkok", "Europe/Paris", "America/Argentina/Buenos_Aires" })
	void acceptsIanaRegionZones(String zone) {
		assertThat(TimeZones.isRegionId(zone)).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = { "UTC", "UTC+7", "GMT", "+07:00", "Etc/GMT-7", "Asia/Nowhere", "asia/phnom_penh", "" })
	void rejectsOffsetsAndUnknownZones(String zone) {
		assertThat(TimeZones.isRegionId(zone)).isFalse();
	}

	@Test
	void provincesUseIsoCodes() {
		assertThat(Province.values()).hasSize(25);
		assertThat(Province.fromCode("KH-12")).contains(Province.KH_12);
		assertThat(Province.KH_12.englishName()).isEqualTo("Phnom Penh");
		assertThat(Province.fromCode("kh-12")).isEmpty();
		assertThat(Province.fromCode("KH-26")).isEmpty();
	}
}
