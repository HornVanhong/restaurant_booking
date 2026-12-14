package com.restaurantbooking.api.booking.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.function.Function;

import org.junit.jupiter.api.Test;

import com.restaurantbooking.api.booking.domain.SlotCalculator.Interval;
import com.restaurantbooking.api.booking.domain.SlotCalculator.Rules;
import com.restaurantbooking.api.booking.domain.SlotCalculator.Slot;

/** TC-073 (grid, overnight, lead time, horizon) and TC-074 (UTC conversion and DST), SPEC-003 §2.4. */
class SlotCalculatorTest {

	private static final ZoneId PP = ZoneId.of("Asia/Phnom_Penh");
	private static final ZoneId NY = ZoneId.of("America/New_York");
	private static final Rules DEFAULT = new Rules(15, 90, 60, 60);

	private static Function<LocalDate, List<Interval>> daily(String opens, String closes) {
		return d -> List.of(new Interval(LocalTime.parse(opens), LocalTime.parse(closes)));
	}

	private static List<String> times(List<Slot> slots) {
		return slots.stream().map(s -> s.time().toString()).toList();
	}

	// --- TC-073 ---

	@Test
	void lastStartIsCloseMinusDurationAndInstantsAreUtc() {
		LocalDate date = LocalDate.of(2027, 1, 15);
		List<Slot> slots = SlotCalculator.candidates(date, PP, daily("11:00", "14:00"), DEFAULT,
				Instant.parse("2027-01-10T00:00:00Z"));
		assertThat(times(slots)).containsExactly("11:00", "11:15", "11:30", "11:45", "12:00", "12:15", "12:30");
		assertThat(slots.getFirst().startsAt()).isEqualTo(Instant.parse("2027-01-15T04:00:00Z"));
		assertThat(slots.getLast().startsAt()).isEqualTo(Instant.parse("2027-01-15T05:30:00Z"));
	}

	@Test
	void gridStartsAtTheOpeningTimeAndFollowsTheInterval() {
		LocalDate date = LocalDate.of(2027, 1, 15);
		Instant now = Instant.parse("2027-01-10T00:00:00Z");
		assertThat(times(SlotCalculator.candidates(date, PP, daily("11:10", "14:00"), DEFAULT, now)))
				.containsExactly("11:10", "11:25", "11:40", "11:55", "12:10", "12:25");
		assertThat(times(SlotCalculator.candidates(date, PP, daily("11:00", "14:00"), new Rules(30, 90, 60, 60), now)))
				.containsExactly("11:00", "11:30", "12:00", "12:30");
		assertThat(SlotCalculator.candidates(date, PP, daily("11:00", "12:00"), DEFAULT, now)).isEmpty();
	}

	@Test
	void overnightTailIsListedUnderTheNextCalendarDate() {
		LocalDate saturday = LocalDate.of(2027, 1, 16);
		Function<LocalDate, List<Interval>> hours = d -> d.equals(saturday)
				? List.of(new Interval(LocalTime.parse("22:00"), LocalTime.parse("02:00"))) : List.of();
		Instant now = Instant.parse("2027-01-10T00:00:00Z");
		assertThat(times(SlotCalculator.candidates(saturday, PP, hours, DEFAULT, now)))
				.containsExactly("22:00", "22:15", "22:30", "22:45", "23:00", "23:15", "23:30", "23:45");
		List<Slot> sunday = SlotCalculator.candidates(saturday.plusDays(1), PP, hours, DEFAULT, now);
		assertThat(times(sunday)).containsExactly("00:00", "00:15", "00:30");
		assertThat(sunday.getFirst().startsAt()).isEqualTo(Instant.parse("2027-01-16T17:00:00Z"));
	}

	@Test
	void specialHoursFromTheHoursFunctionReplaceTheUsualOnes() {
		LocalDate date = LocalDate.of(2027, 1, 15);
		Function<LocalDate, List<Interval>> hours = d -> d.equals(date) ? List.of() : List.of(
				new Interval(LocalTime.parse("11:00"), LocalTime.parse("14:00")));
		assertThat(SlotCalculator.candidates(date, PP, hours, DEFAULT, Instant.parse("2027-01-10T00:00:00Z"))).isEmpty();
	}

	@Test
	void leadTimeRemovesStartsThatAreTooSoon() {
		LocalDate date = LocalDate.of(2027, 1, 15);
		// 11:30 local now, 60 minutes lead: the first bookable start is 12:30.
		assertThat(times(SlotCalculator.candidates(date, PP, daily("11:00", "14:00"), DEFAULT,
				Instant.parse("2027-01-15T04:30:00Z")))).containsExactly("12:30");
		assertThat(times(SlotCalculator.candidates(date, PP, daily("11:00", "14:00"), new Rules(15, 90, 60, 0),
				Instant.parse("2027-01-15T04:30:00Z")))).containsExactly("11:30", "11:45", "12:00", "12:15", "12:30");
	}

	@Test
	void datesOutsideTheHorizonHaveNoSlots() {
		Instant now = Instant.parse("2027-01-10T00:00:00Z"); // 07:00 on 10 Jan in Phnom Penh
		LocalDate today = LocalDate.of(2027, 1, 10);
		assertThat(SlotCalculator.candidates(today.minusDays(1), PP, daily("11:00", "14:00"), DEFAULT, now)).isEmpty();
		assertThat(SlotCalculator.candidates(today.plusDays(61), PP, daily("11:00", "14:00"), DEFAULT, now)).isEmpty();
		assertThat(SlotCalculator.candidates(today.plusDays(60), PP, daily("11:00", "14:00"), DEFAULT, now)).hasSize(7);
		assertThat(SlotCalculator.withinHorizon(today, PP, 60, now)).isTrue();
		// 23:30 UTC on 9 Jan is already 10 Jan in Phnom Penh: "today" is the restaurant's local date.
		assertThat(SlotCalculator.withinHorizon(today, PP, 60, Instant.parse("2027-01-09T23:30:00Z"))).isTrue();
	}

	// --- TC-074 ---

	@Test
	void springForwardGapIsSkippedAndDurationIsElapsedTime() {
		LocalDate date = LocalDate.of(2027, 3, 14);
		List<Slot> slots = SlotCalculator.candidates(date, NY, daily("01:00", "05:00"), DEFAULT,
				Instant.parse("2027-03-01T00:00:00Z"));
		assertThat(times(slots)).containsExactly("01:00", "01:15", "01:30", "01:45", "03:00", "03:15", "03:30");
		assertThat(slots.getFirst().startsAt()).isEqualTo(Instant.parse("2027-03-14T06:00:00Z")); // EST
		assertThat(slots.get(4).startsAt()).isEqualTo(Instant.parse("2027-03-14T07:00:00Z")); // 03:00 EDT
		Instant close = Instant.parse("2027-03-14T09:00:00Z"); // 05:00 EDT
		assertThat(slots).allSatisfy(s -> assertThat(s.startsAt().plus(Duration.ofMinutes(90))).isBeforeOrEqualTo(close));
	}

	@Test
	void fallBackRepeatedHourIsOfferedOnceAtTheEarlierOffset() {
		LocalDate date = LocalDate.of(2027, 11, 7);
		List<Slot> slots = SlotCalculator.candidates(date, NY, daily("00:00", "04:00"), DEFAULT,
				Instant.parse("2027-10-20T00:00:00Z"));
		assertThat(times(slots)).containsExactly("00:00", "00:15", "00:30", "00:45", "01:00", "01:15", "01:30", "01:45",
				"02:00", "02:15", "02:30");
		assertThat(slots.get(4).startsAt()).isEqualTo(Instant.parse("2027-11-07T05:00:00Z")); // 01:00 EDT
		assertThat(slots.getLast().startsAt()).isEqualTo(Instant.parse("2027-11-07T07:30:00Z")); // 02:30 EST
		assertThat(slots.stream().map(Slot::startsAt).toList()).isSorted().doesNotHaveDuplicates();
	}

	@Test
	void phnomPenhHasAFixedOffset() {
		LocalDate date = LocalDate.of(2027, 6, 1);
		List<Slot> slots = SlotCalculator.candidates(date, PP, daily("06:00", "08:00"), DEFAULT,
				Instant.parse("2027-05-20T00:00:00Z"));
		// 06:00 on 1 June in Phnom Penh is 23:00 UTC on 31 May.
		assertThat(slots.getFirst().startsAt()).isEqualTo(Instant.parse("2027-05-31T23:00:00Z"));
		assertThat(slots).allSatisfy(s -> assertThat(s.startsAt().atZone(PP).toLocalTime()).isEqualTo(s.time()));
	}
}
