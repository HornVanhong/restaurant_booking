package com.restaurantbooking.api.restaurant.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalTime;
import java.util.List;

import org.junit.jupiter.api.Test;

/** TC-057: overlap rules of SPEC-002 §2.5 on the weekly circle. */
class WeeklyHoursTest {

	private static WeeklyInterval w(int day, String opens, String closes) {
		return new WeeklyInterval(day, LocalTime.parse(opens), LocalTime.parse(closes));
	}

	private static DailyInterval d(String opens, String closes) {
		return new DailyInterval(LocalTime.parse(opens), LocalTime.parse(closes));
	}

	@Test
	void touchingIntervalsDoNotOverlap() {
		assertThat(OpeningHoursRules.weeklyOverlaps(List.of(w(1, "14:00", "17:00"), w(1, "17:00", "22:00")))).isEmpty();
		assertThat(OpeningHoursRules.weeklyOverlaps(List.of(w(1, "22:00", "02:00"), w(2, "02:00", "10:00")))).isEmpty();
	}

	@Test
	void sameDayOverlapIsDetected() {
		assertThat(OpeningHoursRules.weeklyOverlaps(List.of(w(3, "10:00", "14:00"), w(3, "13:59", "15:00"), w(4, "10:00", "14:00"))))
				.containsExactly(0, 1);
	}

	@Test
	void overnightIntervalOverlapsTheNextDay() {
		assertThat(OpeningHoursRules.weeklyOverlaps(List.of(w(6, "22:00", "02:00"), w(7, "01:00", "10:00"))))
				.containsExactly(0, 1);
		assertThat(OpeningHoursRules.weeklyOverlaps(List.of(w(6, "22:00", "02:00"), w(7, "02:00", "10:00")))).isEmpty();
	}

	@Test
	void sundayOvernightWrapsIntoMonday() {
		assertThat(OpeningHoursRules.weeklyOverlaps(List.of(w(7, "22:00", "02:00"), w(1, "01:00", "05:00"))))
				.containsExactly(0, 1);
		assertThat(OpeningHoursRules.weeklyOverlaps(List.of(w(7, "22:00", "02:00"), w(1, "02:00", "05:00")))).isEmpty();
	}

	@Test
	void almostFullDayIntervalOverlapsEverythingThatDay() {
		assertThat(OpeningHoursRules.weeklyOverlaps(List.of(w(2, "00:01", "00:00"), w(2, "12:00", "13:00"))))
				.containsExactly(0, 1);
	}

	@Test
	void dailyOverlapsDoNotWrapAcrossDays() {
		assertThat(OpeningHoursRules.dailyOverlaps(List.of(d("11:00", "15:00"), d("18:00", "01:00")))).isEmpty();
		assertThat(OpeningHoursRules.dailyOverlaps(List.of(d("18:00", "02:00"), d("23:00", "23:30")))).containsExactly(0, 1);
		// 22:00-02:00 belongs to this date; a 01:00 interval on the same date starts before it, not after.
		assertThat(OpeningHoursRules.dailyOverlaps(List.of(d("22:00", "02:00"), d("01:00", "03:00")))).isEmpty();
	}
}
