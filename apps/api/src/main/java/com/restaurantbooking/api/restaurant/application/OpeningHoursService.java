package com.restaurantbooking.api.restaurant.application;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.SortedSet;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.ExceptionView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OpeningHoursView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.WeeklyHoursView;
import com.restaurantbooking.api.restaurant.domain.DailyInterval;
import com.restaurantbooking.api.restaurant.domain.LocalTimes;
import com.restaurantbooking.api.restaurant.domain.OpeningException;
import com.restaurantbooking.api.restaurant.domain.OpeningHoursRules;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.WeeklyInterval;
import com.restaurantbooking.api.restaurant.infrastructure.OpeningExceptionRepository;
import com.restaurantbooking.api.restaurant.infrastructure.RestaurantRepository;

/** Weekly hours and date exceptions in restaurant local time (FR-008 hours part, D-011, SPEC-002 §2.5). */
@Service
public class OpeningHoursService {

	static final int MAX_EXCEPTION_DAYS_AHEAD = 365;

	private final RestaurantAccess access;
	private final RestaurantRepository restaurants;
	private final OpeningExceptionRepository exceptions;
	private final AuditLog audit;
	private final Clock clock;

	OpeningHoursService(RestaurantAccess access, RestaurantRepository restaurants, OpeningExceptionRepository exceptions,
			AuditLog audit, Clock clock) {
		this.access = access;
		this.restaurants = restaurants;
		this.exceptions = exceptions;
		this.audit = audit;
		this.clock = clock;
	}

	public record WeeklyIntervalInput(Integer day, String opens, String closes) {
	}

	public record WeeklyHoursInput(List<WeeklyIntervalInput> weekly) {
	}

	public record TimeRangeInput(String opens, String closes) {
	}

	public record ExceptionInput(Boolean closed, List<TimeRangeInput> intervals, String note) {
	}

	@Transactional(readOnly = true)
	public WeeklyHoursView weekly(Actor actor, UUID restaurantId) {
		return WeeklyHoursView.of(access.requireOwned(restaurantId, actor));
	}

	@Transactional
	public WeeklyHoursView replaceWeekly(Actor actor, UUID restaurantId, WeeklyHoursInput in) {
		Restaurant restaurant = access.requireOwned(restaurantId, actor);
		List<FieldError> errors = new ArrayList<>();
		List<WeeklyInterval> intervals = new ArrayList<>();
		List<WeeklyIntervalInput> input = in == null || in.weekly() == null ? null : in.weekly();
		if (input == null) {
			throw ApiException.validation(List.of(new FieldError("weekly", "is required")));
		}
		int[] perDay = new int[8];
		for (int i = 0; i < input.size(); i++) {
			WeeklyIntervalInput w = input.get(i);
			String field = "weekly[" + i + "]";
			if (w == null || w.day() == null || w.day() < 1 || w.day() > 7) {
				errors.add(new FieldError(field + ".day", "must be from 1 (Monday) to 7 (Sunday)"));
				continue;
			}
			LocalTime opens = time(w.opens(), field + ".opens", errors);
			LocalTime closes = time(w.closes(), field + ".closes", errors);
			if (opens == null || closes == null) {
				continue;
			}
			if (opens.equals(closes)) {
				errors.add(new FieldError(field, "opening and closing times must differ"));
				continue;
			}
			if (++perDay[w.day()] == OpeningHoursRules.MAX_INTERVALS_PER_DAY + 1) {
				errors.add(new FieldError("weekly", "at most " + OpeningHoursRules.MAX_INTERVALS_PER_DAY
						+ " intervals per day"));
			}
			intervals.add(new WeeklyInterval(w.day(), opens, closes));
		}
		if (errors.isEmpty()) {
			SortedSet<Integer> overlaps = OpeningHoursRules.weeklyOverlaps(intervals);
			overlaps.forEach(i -> errors.add(new FieldError("weekly[" + i + "]", "overlaps another interval")));
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		restaurant.replaceWeeklyHours(intervals);
		restaurant.touch(clock.instant());
		audit.record(actor, AuditAction.HOURS_UPDATED, OwnerRestaurantService.TARGET, restaurantId, restaurantId,
				Map.of("intervals", intervals.size()));
		return WeeklyHoursView.of(restaurant);
	}

	@Transactional(readOnly = true)
	public List<ExceptionView> upcomingExceptions(Actor actor, UUID restaurantId) {
		Restaurant restaurant = access.requireOwned(restaurantId, actor);
		LocalDate today = today(restaurant);
		return exceptions.findBetween(restaurantId, today, today.plusDays(MAX_EXCEPTION_DAYS_AHEAD)).stream()
				.map(ExceptionView::of).toList();
	}

	/** Weekly hours and upcoming exceptions of any restaurant, for an administrator's review. */
	@Transactional(readOnly = true)
	public OpeningHoursView forReview(UUID restaurantId) {
		Restaurant restaurant = restaurants.findById(restaurantId).orElseThrow(ApiException::notFound);
		LocalDate today = today(restaurant);
		return new OpeningHoursView(WeeklyHoursView.of(restaurant).weekly(),
				exceptions.findBetween(restaurantId, today, today.plusDays(MAX_EXCEPTION_DAYS_AHEAD)).stream()
						.map(ExceptionView::of).toList());
	}

	@Transactional
	public ExceptionView putException(Actor actor, UUID restaurantId, String dateText, ExceptionInput in) {
		Restaurant restaurant = access.requireOwned(restaurantId, actor);
		List<FieldError> errors = new ArrayList<>();
		LocalDate date = date(dateText, restaurant, errors);
		if (in == null || in.closed() == null) {
			errors.add(new FieldError("closed", "is required"));
		}
		List<DailyInterval> intervals = new ArrayList<>();
		List<TimeRangeInput> ranges = in == null || in.intervals() == null ? List.of() : in.intervals();
		if (in != null && Boolean.TRUE.equals(in.closed()) && !ranges.isEmpty()) {
			errors.add(new FieldError("intervals", "must be empty when closed is true"));
		}
		if (in != null && Boolean.FALSE.equals(in.closed())) {
			if (ranges.isEmpty() || ranges.size() > OpeningHoursRules.MAX_INTERVALS_PER_DAY) {
				errors.add(new FieldError("intervals", "must contain 1 to " + OpeningHoursRules.MAX_INTERVALS_PER_DAY
						+ " intervals when closed is false"));
			}
			for (int i = 0; i < ranges.size(); i++) {
				TimeRangeInput r = ranges.get(i);
				String field = "intervals[" + i + "]";
				LocalTime opens = r == null ? null : time(r.opens(), field + ".opens", errors);
				LocalTime closes = r == null ? null : time(r.closes(), field + ".closes", errors);
				if (r == null) {
					errors.add(new FieldError(field, "is required"));
				}
				else if (opens != null && closes != null) {
					if (opens.equals(closes)) {
						errors.add(new FieldError(field, "opening and closing times must differ"));
					}
					else {
						intervals.add(new DailyInterval(opens, closes));
					}
				}
			}
			if (errors.isEmpty()) {
				OpeningHoursRules.dailyOverlaps(intervals)
						.forEach(i -> errors.add(new FieldError("intervals[" + i + "]", "overlaps another interval")));
			}
		}
		String note = in == null || in.note() == null || in.note().isBlank() ? null : in.note().strip();
		if (note != null && note.codePointCount(0, note.length()) > 100) {
			errors.add(new FieldError("note", "must be at most 100 characters"));
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		OpeningException exception = exceptions.findByRestaurantIdAndDate(restaurantId, date)
				.orElseGet(() -> new OpeningException(restaurantId, date));
		exception.set(in.closed(), intervals, note);
		exceptions.saveAndFlush(exception);
		audit.record(actor, AuditAction.HOURS_EXCEPTION_SET, "OPENING_EXCEPTION", exception.getId(), restaurantId,
				Map.of("date", date.toString(), "closed", in.closed()));
		return ExceptionView.of(exception);
	}

	@Transactional
	public void deleteException(Actor actor, UUID restaurantId, String dateText) {
		access.requireOwned(restaurantId, actor);
		LocalDate date = parseDate(dateText);
		OpeningException exception = exceptions.findByRestaurantIdAndDate(restaurantId, date)
				.orElseThrow(ApiException::notFound);
		exceptions.delete(exception);
		audit.record(actor, AuditAction.HOURS_EXCEPTION_DELETED, "OPENING_EXCEPTION", exception.getId(), restaurantId,
				Map.of("date", date.toString()));
	}

	private LocalDate date(String text, Restaurant restaurant, List<FieldError> errors) {
		LocalDate date = parseDate(text);
		LocalDate today = today(restaurant);
		if (date.isBefore(today) || date.isAfter(today.plusDays(MAX_EXCEPTION_DAYS_AHEAD))) {
			errors.add(new FieldError("date", "must be from today to " + MAX_EXCEPTION_DAYS_AHEAD
					+ " days ahead in the restaurant's time zone"));
		}
		return date;
	}

	private static LocalDate parseDate(String text) {
		try {
			return LocalDate.parse(text);
		}
		catch (RuntimeException ex) {
			throw ApiException.validation(List.of(new FieldError("date", "must be an ISO date (YYYY-MM-DD)")));
		}
	}

	private LocalDate today(Restaurant restaurant) {
		return LocalDate.ofInstant(clock.instant(), ZoneId.of(restaurant.getTimeZone()));
	}

	private static LocalTime time(String text, String field, List<FieldError> errors) {
		LocalTime time = LocalTimes.parse(text);
		if (time == null) {
			errors.add(new FieldError(field, "must be a time HH:mm"));
		}
		return time;
	}
}
