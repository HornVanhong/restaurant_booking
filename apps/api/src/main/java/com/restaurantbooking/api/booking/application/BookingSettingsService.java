package com.restaurantbooking.api.booking.application;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.booking.application.BookingViews.BookingSettingsView;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.RestaurantAccess;
import com.restaurantbooking.api.restaurant.domain.BookingSettings;
import com.restaurantbooking.api.restaurant.domain.Restaurant;

/** Booking rules per restaurant (FR-008, D-002, SPEC-003 §2.2). Changes apply to new bookings only. */
@Service
public class BookingSettingsService {

	private final RestaurantAccess access;
	private final AuditLog audit;
	private final Clock clock;

	BookingSettingsService(RestaurantAccess access, AuditLog audit, Clock clock) {
		this.access = access;
		this.audit = audit;
		this.clock = clock;
	}

	/** All fields required (PUT replaces the whole set). */
	public record SettingsInput(Integer slotIntervalMinutes, Integer durationMinutes, Integer bufferMinutes,
			Integer horizonDays, Integer minLeadMinutes, Integer partySizeMin, Integer partySizeMax,
			Integer customerCancelCutoffMinutes) {
	}

	@Transactional(readOnly = true)
	public BookingSettingsView get(Actor actor, UUID restaurantId) {
		return BookingSettingsView.of(access.requireOwned(restaurantId, actor).getBookingSettings());
	}

	@Transactional
	public BookingSettingsView replace(Actor actor, UUID restaurantId, SettingsInput in) {
		Restaurant restaurant = access.requireOwnedForUpdate(restaurantId, actor);
		if (in == null) {
			throw ApiException.validation(List.of(new FieldError("body", "is required")));
		}
		List<FieldError> errors = new ArrayList<>();
		int slot = check(errors, "slotIntervalMinutes", in.slotIntervalMinutes(), 15, 60, 15);
		if (slot == 45) {
			errors.add(new FieldError("slotIntervalMinutes", "must be 15, 30 or 60"));
		}
		int duration = check(errors, "durationMinutes", in.durationMinutes(), 30, 360, 15);
		int buffer = check(errors, "bufferMinutes", in.bufferMinutes(), 0, 120, 5);
		int horizon = check(errors, "horizonDays", in.horizonDays(), 1, 365, 1);
		int lead = check(errors, "minLeadMinutes", in.minLeadMinutes(), 0, 10080, 1);
		int min = check(errors, "partySizeMin", in.partySizeMin(), 1, BookingSettings.MAX_PARTY_SIZE, 1);
		int max = check(errors, "partySizeMax", in.partySizeMax(), 1, BookingSettings.MAX_PARTY_SIZE, 1);
		int cutoff = check(errors, "customerCancelCutoffMinutes", in.customerCancelCutoffMinutes(), 0, 10080, 1);
		if (in.partySizeMin() != null && in.partySizeMax() != null && max < min) {
			errors.add(new FieldError("partySizeMax", "must not be less than partySizeMin"));
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		BookingSettingsView before = BookingSettingsView.of(restaurant.getBookingSettings());
		BookingSettings next = new BookingSettings(slot, duration, buffer, horizon, lead, min, max, cutoff);
		BookingSettingsView after = BookingSettingsView.of(next);
		restaurant.replaceBookingSettings(next);
		restaurant.touch(clock.instant());
		audit.record(actor, AuditAction.BOOKING_SETTINGS_UPDATED, "RESTAURANT", restaurantId, restaurantId,
				Map.of("fields", changedFields(before, after)));
		return after;
	}

	private static int check(List<FieldError> errors, String field, Integer value, int min, int max, int step) {
		if (value == null) {
			errors.add(new FieldError(field, "is required"));
			return 0;
		}
		if (value < min || value > max || value % step != 0) {
			errors.add(new FieldError(field, step == 1 ? "must be from " + min + " to " + max
					: "must be from " + min + " to " + max + " in steps of " + step));
		}
		return value;
	}

	private static List<String> changedFields(BookingSettingsView a, BookingSettingsView b) {
		List<String> fields = new ArrayList<>();
		if (a.slotIntervalMinutes() != b.slotIntervalMinutes()) fields.add("slotIntervalMinutes");
		if (a.durationMinutes() != b.durationMinutes()) fields.add("durationMinutes");
		if (a.bufferMinutes() != b.bufferMinutes()) fields.add("bufferMinutes");
		if (a.horizonDays() != b.horizonDays()) fields.add("horizonDays");
		if (a.minLeadMinutes() != b.minLeadMinutes()) fields.add("minLeadMinutes");
		if (a.partySizeMin() != b.partySizeMin()) fields.add("partySizeMin");
		if (a.partySizeMax() != b.partySizeMax()) fields.add("partySizeMax");
		if (a.customerCancelCutoffMinutes() != b.customerCancelCutoffMinutes()) fields.add("customerCancelCutoffMinutes");
		return fields;
	}
}
