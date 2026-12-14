package com.restaurantbooking.api.booking.application;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.booking.application.BookingViews.AnalyticsDay;
import com.restaurantbooking.api.booking.application.BookingViews.AnalyticsView;
import com.restaurantbooking.api.booking.application.BookingViews.StatusTotals;
import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.DayStatusCount;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.RestaurantAccess;
import com.restaurantbooking.api.restaurant.domain.Restaurant;

/** Booking figures for an owner's restaurant over local dates (FR-023, SPEC-005 §3.1). */
@Service
public class OwnerAnalyticsService {

	public static final int MAX_RANGE_DAYS = 366;
	public static final int DEFAULT_RANGE_DAYS = 30;

	private final RestaurantAccess access;
	private final ReservationRepository reservations;
	private final Clock clock;

	OwnerAnalyticsService(RestaurantAccess access, ReservationRepository reservations, Clock clock) {
		this.access = access;
		this.reservations = reservations;
		this.clock = clock;
	}

	/** {@code from}/{@code to} are restaurant-local dates (inclusive); null means the last 30 days ending today. */
	@Transactional(readOnly = true)
	public AnalyticsView analytics(Actor actor, UUID restaurantId, LocalDate from, LocalDate to) {
		Restaurant restaurant = access.requireOwned(restaurantId, actor);
		ZoneId zone = ZoneId.of(restaurant.getTimeZone());
		LocalDate end = to == null ? LocalDate.ofInstant(clock.instant(), zone) : to;
		LocalDate start = from == null ? end.minusDays(DEFAULT_RANGE_DAYS - 1) : from;
		if (end.isBefore(start)) {
			throw ApiException.validation(List.of(new FieldError("to", "must not be before from")));
		}
		if (ChronoUnit.DAYS.between(start, end) >= MAX_RANGE_DAYS) {
			throw ApiException.validation(
					List.of(new FieldError("to", "the range may cover at most " + MAX_RANGE_DAYS + " days")));
		}
		Map<LocalDate, List<DayStatusCount>> byDate = reservations
				.countByDay(restaurantId, restaurant.getTimeZone(), start.atStartOfDay(zone).toInstant(),
						end.plusDays(1).atStartOfDay(zone).toInstant())
				.stream().collect(Collectors.groupingBy(DayStatusCount::date));

		Map<ReservationStatus, StatusTotals> byStatus = new EnumMap<>(ReservationStatus.class);
		for (ReservationStatus status : ReservationStatus.values()) {
			byStatus.put(status, new StatusTotals(0, 0));
		}
		List<AnalyticsDay> days = new ArrayList<>();
		long total = 0;
		long covers = 0;
		for (LocalDate date = start; !date.isAfter(end); date = date.plusDays(1)) {
			Map<ReservationStatus, Long> counts = new EnumMap<>(ReservationStatus.class);
			long dayCovers = 0;
			for (DayStatusCount row : byDate.getOrDefault(date, List.of())) {
				counts.put(row.status(), row.reservations());
				byStatus.merge(row.status(), new StatusTotals(row.reservations(), row.guests()),
						(a, b) -> new StatusTotals(a.reservations() + b.reservations(), a.covers() + b.covers()));
				total += row.reservations();
				// Covers are guests who are expected or were served (SPEC-005 §9.1 #1).
				if (row.status() == ReservationStatus.CONFIRMED || row.status() == ReservationStatus.COMPLETED) {
					dayCovers += row.guests();
				}
			}
			covers += dayCovers;
			days.add(new AnalyticsDay(date, counts.getOrDefault(ReservationStatus.CONFIRMED, 0L),
					counts.getOrDefault(ReservationStatus.COMPLETED, 0L),
					counts.getOrDefault(ReservationStatus.CANCELLED, 0L),
					counts.getOrDefault(ReservationStatus.NO_SHOW, 0L), dayCovers));
		}
		return new AnalyticsView(start, end, restaurant.getTimeZone(), new StatusTotals(total, covers), byStatus, days);
	}
}
