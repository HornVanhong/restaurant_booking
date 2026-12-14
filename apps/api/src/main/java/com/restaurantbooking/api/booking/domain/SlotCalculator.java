package com.restaurantbooking.api.booking.domain;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeMap;
import java.util.function.Function;

/**
 * Candidate reservation start times for one local date (FR-008, FR-010, D-011, NFR-003, SPEC-003 §2.4). Pure: all
 * inputs are passed in, so the rules are unit-tested with fixed clocks.
 *
 * <ul>
 * <li>Starts are generated on the wall clock from each interval's opening time, every {@code slotIntervalMinutes}.</li>
 * <li>A slot belongs to the local calendar date it starts on, so the after-midnight tail of an overnight interval is
 * listed under the next date.</li>
 * <li>A local time inside a DST gap is skipped; in a DST overlap only the earlier offset (first occurrence) is used.</li>
 * <li>A slot is kept only if {@code start + duration} (elapsed time) is not after the interval's closing instant.</li>
 * </ul>
 */
public final class SlotCalculator {

	/** An opening interval in local wall time; {@code closes <= opens} means it ends the next day. */
	public record Interval(LocalTime opens, LocalTime closes) {
	}

	public record Rules(int slotIntervalMinutes, int durationMinutes, int horizonDays, int minLeadMinutes) {
	}

	public record Slot(LocalTime time, Instant startsAt) {
	}

	private SlotCalculator() {
	}

	/** Whether {@code date} is inside the bookable window: today .. today + horizon, in the restaurant's zone. */
	public static boolean withinHorizon(LocalDate date, ZoneId zone, int horizonDays, Instant now) {
		LocalDate today = LocalDate.ofInstant(now, zone);
		return !date.isBefore(today) && !date.isAfter(today.plusDays(horizonDays));
	}

	/**
	 * @param hours the opening intervals of a local date (its exception if one exists, else its weekly hours)
	 */
	public static List<Slot> candidates(LocalDate date, ZoneId zone, Function<LocalDate, List<Interval>> hours,
			Rules rules, Instant now) {
		if (!withinHorizon(date, zone, rules.horizonDays(), now)) {
			return List.of();
		}
		Instant earliest = now.plus(Duration.ofMinutes(rules.minLeadMinutes()));
		Duration duration = Duration.ofMinutes(rules.durationMinutes());
		TreeMap<Instant, Slot> slots = new TreeMap<>();
		for (LocalDate day : List.of(date.minusDays(1), date)) {
			for (Interval interval : hours.apply(day)) {
				LocalDateTime open = day.atTime(interval.opens());
				LocalDateTime close = interval.closes().isAfter(interval.opens()) ? day.atTime(interval.closes())
						: day.plusDays(1).atTime(interval.closes());
				Instant closeInstant = ZonedDateTime.ofLocal(close, zone, null).withLaterOffsetAtOverlap().toInstant();
				for (LocalDateTime t = open; t.isBefore(close); t = t.plusMinutes(rules.slotIntervalMinutes())) {
					if (!t.toLocalDate().equals(date) || zone.getRules().getValidOffsets(t).isEmpty()) {
						continue; // other date, or a local time that does not exist (DST gap)
					}
					Instant start = ZonedDateTime.ofLocal(t, zone, null).withEarlierOffsetAtOverlap().toInstant();
					if (start.plus(duration).isAfter(closeInstant) || start.isBefore(earliest)) {
						continue;
					}
					slots.putIfAbsent(start, new Slot(t.toLocalTime(), start));
				}
			}
		}
		return new ArrayList<>(slots.values());
	}
}
