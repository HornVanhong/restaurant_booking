package com.restaurantbooking.api.booking.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.function.Function;

import org.junit.jupiter.api.Test;

import com.restaurantbooking.api.booking.domain.SlotCalculator.Interval;

/** TC-226 (unit part): when an owner-entered booking may start (FR-034, FR-Q-011, SPEC-010 §5). */
class OwnerBookingRulesTest {

	private static final ZoneId PP = ZoneId.of("Asia/Phnom_Penh");
	private static final LocalDate TODAY = LocalDate.of(2027, 3, 10);
	/** 2027-03-10 14:07 in Phnom Penh. */
	private static final Instant NOW = at(TODAY, "14:07");

	private static Instant at(LocalDate date, String time) {
		return LocalDateTime.of(date, LocalTime.parse(time)).atZone(PP).toInstant();
	}

	private static Function<LocalDate, List<Interval>> daily(String opens, String closes) {
		return day -> List.of(new Interval(LocalTime.parse(opens), LocalTime.parse(closes)));
	}

	private static String problem(Instant start, Function<LocalDate, List<Interval>> hours) {
		return OwnerBookingRules.startProblem(start, PP, 60, hours, NOW).orElse(null);
	}

	@Test
	void aWalkInMayStartNowAndOffTheSlotGrid() {
		assertThat(problem(NOW, daily("10:00", "22:00"))).isNull();
		assertThat(problem(at(TODAY, "14:13"), daily("10:00", "22:00"))).isNull();
	}

	@Test
	void theStartMayBeUpToThirtyMinutesInThePast() {
		assertThat(problem(NOW.minusSeconds(29 * 60), daily("10:00", "22:00"))).isNull();
		assertThat(problem(NOW.minusSeconds(30 * 60), daily("10:00", "22:00"))).isNull();
		assertThat(problem(NOW.minusSeconds(31 * 60), daily("10:00", "22:00"))).contains("30 minutes in the past");
	}

	@Test
	void theStartMustBeInsideOpeningHoursButTheVisitMayRunPastClosing() {
		assertThat(problem(at(TODAY, "21:40"), daily("10:00", "22:00"))).isNull(); // ends 23:10, after closing
		assertThat(problem(at(TODAY, "22:00"), daily("10:00", "22:00"))).contains("opening hours");
		assertThat(problem(at(TODAY.plusDays(1), "09:59"), daily("10:00", "22:00"))).contains("opening hours");
		assertThat(problem(at(TODAY, "18:00"), day -> List.of())).contains("opening hours"); // closed date
	}

	@Test
	void theAfterMidnightPartOfAnOvernightIntervalCounts() {
		Function<LocalDate, List<Interval>> lateNight = daily("17:00", "02:00");
		assertThat(problem(at(TODAY.plusDays(1), "01:30"), lateNight)).isNull();
		assertThat(problem(at(TODAY.plusDays(1), "02:00"), lateNight)).contains("opening hours");
		// Only the previous day's interval reaches past midnight: a closed previous day leaves 01:30 closed.
		Function<LocalDate, List<Interval>> previousClosed = day -> day.equals(TODAY) ? List.of()
				: List.of(new Interval(LocalTime.of(17, 0), LocalTime.of(2, 0)));
		assertThat(problem(at(TODAY.plusDays(1), "01:30"), previousClosed)).contains("opening hours");
	}

	@Test
	void theDateMustBeWithinTheHorizon() {
		assertThat(problem(at(TODAY.plusDays(60), "12:00"), daily("10:00", "22:00"))).isNull();
		assertThat(problem(at(TODAY.plusDays(61), "12:00"), daily("10:00", "22:00"))).contains("60 days ahead");
	}
}
