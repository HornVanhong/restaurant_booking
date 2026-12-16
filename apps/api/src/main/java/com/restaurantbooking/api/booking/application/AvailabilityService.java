package com.restaurantbooking.api.booking.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.booking.application.BookingViews.AvailabilityView;
import com.restaurantbooking.api.booking.application.BookingViews.SlotView;
import com.restaurantbooking.api.booking.domain.SlotCalculator;
import com.restaurantbooking.api.booking.domain.SlotCalculator.Interval;
import com.restaurantbooking.api.booking.domain.SlotCalculator.Slot;
import com.restaurantbooking.api.booking.domain.TableAllocator;
import com.restaurantbooking.api.booking.domain.TableAllocator.Block;
import com.restaurantbooking.api.booking.domain.TableAllocator.TableInfo;
import com.restaurantbooking.api.booking.infrastructure.DiningTableRepository;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.restaurant.application.PublicRestaurantQuery;
import com.restaurantbooking.api.restaurant.domain.BookingSettings;
import com.restaurantbooking.api.restaurant.domain.OpeningException;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.WeeklyInterval;
import com.restaurantbooking.api.restaurant.infrastructure.OpeningExceptionRepository;

/** Free start times for a date and party size (FR-010, SPEC-003 §2.4–2.5). */
@Service
public class AvailabilityService {

	private final PublicRestaurantQuery restaurants;
	private final OpeningExceptionRepository exceptions;
	private final DiningTableRepository tables;
	private final ReservationRepository reservations;
	private final Clock clock;

	AvailabilityService(PublicRestaurantQuery restaurants, OpeningExceptionRepository exceptions,
			DiningTableRepository tables, ReservationRepository reservations, Clock clock) {
		this.restaurants = restaurants;
		this.exceptions = exceptions;
		this.tables = tables;
		this.reservations = reservations;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public AvailabilityView availability(String slug, LocalDate date, int partySize) {
		Restaurant restaurant = restaurants.findPublic(slug);
		BookingSettings settings = restaurant.getBookingSettings();
		ZoneId zone = ZoneId.of(restaurant.getTimeZone());
		Instant now = clock.instant();
		requirePartySize(settings, partySize);
		if (!SlotCalculator.withinHorizon(date, zone, settings.horizonDays(), now)) {
			throw ApiException.validation(List.of(new FieldError("date",
					"must be from today to " + settings.horizonDays() + " days ahead in the restaurant's time zone")));
		}
		List<Slot> candidates = candidates(restaurant, date, now);
		List<SlotView> free = candidates.isEmpty() ? List.of() : freeSlots(restaurant, candidates, partySize);
		return new AvailabilityView(date, restaurant.getTimeZone(), partySize, settings.durationMinutes(), free);
	}

	/** Every start time offered on the date, before checking tables (SPEC-003 §2.4). */
	List<Slot> candidates(Restaurant restaurant, LocalDate date, Instant now) {
		BookingSettings s = restaurant.getBookingSettings();
		return SlotCalculator.candidates(date, ZoneId.of(restaurant.getTimeZone()), hours(restaurant, date),
				new SlotCalculator.Rules(s.slotIntervalMinutes(), s.durationMinutes(), s.horizonDays(), s.minLeadMinutes()),
				now);
	}

	/**
	 * The opening intervals of {@code date} and the day before it (for overnight intervals): a date's exception if
	 * one exists, else its weekly hours (D-011).
	 */
	Function<LocalDate, List<Interval>> hours(Restaurant restaurant, LocalDate date) {
		Map<LocalDate, OpeningException> byDate = new HashMap<>();
		for (OpeningException e : exceptions.findBetween(restaurant.getId(), date.minusDays(1), date)) {
			byDate.put(e.getDate(), e);
		}
		List<WeeklyInterval> weekly = restaurant.getWeeklyHours();
		return day -> {
			OpeningException exception = byDate.get(day);
			if (exception != null) {
				return exception.isClosed() ? List.of()
						: exception.getIntervals().stream().map(i -> new Interval(i.opens(), i.closes())).toList();
			}
			int dow = day.getDayOfWeek().getValue();
			return weekly.stream().filter(w -> w.day() == dow).map(w -> new Interval(w.opens(), w.closes())).toList();
		};
	}

	private List<SlotView> freeSlots(Restaurant restaurant, List<Slot> candidates, int partySize) {
		BookingSettings s = restaurant.getBookingSettings();
		Duration blocked = Duration.ofMinutes(s.durationMinutes() + s.bufferMinutes());
		List<TableInfo> fitting = tableInfos(restaurant).stream().filter(t -> t.fits(partySize)).toList();
		if (fitting.isEmpty()) {
			return List.of();
		}
		Instant from = candidates.getFirst().startsAt();
		Instant to = candidates.getLast().startsAt().plus(blocked);
		List<Block> blocks = reservations.blocks(restaurant.getId(), from, to);
		return candidates.stream()
				.filter(slot -> TableAllocator.choose(fitting, partySize, slot.startsAt(),
						slot.startsAt().plus(blocked), blocks).isPresent())
				.map(slot -> new SlotView(com.restaurantbooking.api.restaurant.domain.LocalTimes.format(slot.time()),
						slot.startsAt()))
				.toList();
	}

	List<TableInfo> tableInfos(Restaurant restaurant) {
		return tables.list(restaurant.getId()).stream()
				.map(t -> new TableInfo(t.id(), t.label(), t.minCapacity(), t.capacity(), t.active())).toList();
	}

	static void requirePartySize(BookingSettings settings, int partySize) {
		if (partySize < settings.partySizeMin() || partySize > settings.partySizeMax()) {
			throw ApiException.validation(List.of(new FieldError("partySize",
					"must be from " + settings.partySizeMin() + " to " + settings.partySizeMax() + " for this restaurant")));
		}
	}
}
