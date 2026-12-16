package com.restaurantbooking.api.booking.domain;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;

import com.restaurantbooking.api.booking.domain.SlotCalculator.Interval;

/**
 * When an owner-entered booking may start (FR-034, FR-Q-011, SPEC-010 §2.2 step 3 and §9.1 #2). Pure, unit-tested.
 * Unlike online bookings there is no minimum lead time and no slot grid; the start may be up to
 * {@link #MAX_PAST_MINUTES} minutes in the past; it must fall inside opening hours, and the visit may run past
 * closing.
 */
public final class OwnerBookingRules {

	public static final int MAX_PAST_MINUTES = 30;

	private OwnerBookingRules() {
	}

	/** Why {@code start} is not allowed, or empty when it is. */
	public static Optional<String> startProblem(Instant start, ZoneId zone, int horizonDays,
			Function<LocalDate, List<Interval>> hours, Instant now) {
		if (start.isBefore(now.minus(Duration.ofMinutes(MAX_PAST_MINUTES)))) {
			return Optional.of("must not be more than " + MAX_PAST_MINUTES + " minutes in the past");
		}
		LocalDate date = LocalDate.ofInstant(start, zone);
		if (date.isAfter(LocalDate.ofInstant(now, zone).plusDays(horizonDays))) {
			return Optional.of("must be at most " + horizonDays + " days ahead in the restaurant's time zone");
		}
		if (!isOpen(start, zone, hours)) {
			return Optional.of("must be within the restaurant's opening hours");
		}
		return Optional.empty();
	}

	/** Whether {@code start} lies in an opening interval of its local date or of the previous date (overnight). */
	static boolean isOpen(Instant start, ZoneId zone, Function<LocalDate, List<Interval>> hours) {
		LocalDate date = LocalDate.ofInstant(start, zone);
		for (LocalDate day : List.of(date.minusDays(1), date)) {
			for (Interval interval : hours.apply(day)) {
				LocalDateTime open = day.atTime(interval.opens());
				LocalDateTime close = interval.closes().isAfter(interval.opens()) ? day.atTime(interval.closes())
						: day.plusDays(1).atTime(interval.closes());
				Instant openInstant = ZonedDateTime.ofLocal(open, zone, null).withEarlierOffsetAtOverlap().toInstant();
				Instant closeInstant = ZonedDateTime.ofLocal(close, zone, null).withLaterOffsetAtOverlap().toInstant();
				if (!start.isBefore(openInstant) && start.isBefore(closeInstant)) {
					return true;
				}
			}
		}
		return false;
	}
}
