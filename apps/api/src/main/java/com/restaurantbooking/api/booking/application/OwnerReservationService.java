package com.restaurantbooking.api.booking.application;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.booking.application.BookingViews.OwnerReservationView;
import com.restaurantbooking.api.booking.domain.CancelledBy;
import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.ReservationRow;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.restaurant.application.RestaurantAccess;
import com.restaurantbooking.api.restaurant.domain.Restaurant;

/**
 * Restaurant-side reservation operations (FR-014, D-005, D-006, SPEC-003 §2.7–2.8). Every call is tenant-checked
 * first; reservations are then loaded by (restaurant, reservation) so a foreign id is simply not found.
 */
@Service
public class OwnerReservationService {

	public static final int MAX_RANGE_DAYS = 31;
	static final String TARGET = "RESERVATION";

	private final RestaurantAccess access;
	private final ReservationRepository reservations;
	private final AuditLog audit;
	private final Clock clock;

	OwnerReservationService(RestaurantAccess access, ReservationRepository reservations, AuditLog audit, Clock clock) {
		this.access = access;
		this.reservations = reservations;
		this.audit = audit;
		this.clock = clock;
	}

	/** {@code from}/{@code to} are restaurant-local dates (inclusive); null means today. */
	@Transactional(readOnly = true)
	public PageResponse<OwnerReservationView> list(Actor actor, UUID restaurantId, LocalDate from, LocalDate to,
			Set<ReservationStatus> statuses, int page, int size) {
		Restaurant restaurant = access.requireOwned(restaurantId, actor);
		ZoneId zone = ZoneId.of(restaurant.getTimeZone());
		LocalDate today = LocalDate.ofInstant(clock.instant(), zone);
		LocalDate start = from == null ? (to == null ? today : to) : from;
		LocalDate end = to == null ? start : to;
		if (end.isBefore(start)) {
			throw ApiException.validation(List.of(new FieldError("to", "must not be before from")));
		}
		if (ChronoUnit.DAYS.between(start, end) >= MAX_RANGE_DAYS) {
			throw ApiException.validation(List.of(new FieldError("to", "the range may cover at most " + MAX_RANGE_DAYS + " days")));
		}
		Instant fromInstant = start.atStartOfDay(zone).toInstant();
		Instant toInstant = end.plusDays(1).atStartOfDay(zone).toInstant();
		ReservationRepository.Page result = reservations.pageForRestaurant(restaurantId, fromInstant, toInstant,
				statuses, page, size);
		return PageResponse.of(result.rows().stream().map(OwnerReservationView::of).toList(), page, size,
				result.total());
	}

	@Transactional(readOnly = true)
	public OwnerReservationView get(Actor actor, UUID restaurantId, UUID id) {
		access.requireOwned(restaurantId, actor);
		return OwnerReservationView.of(reservations.findForRestaurant(restaurantId, id, false)
				.orElseThrow(ApiException::notFound));
	}

	@Transactional
	public OwnerReservationView cancel(Actor actor, UUID restaurantId, UUID id, String reasonText) {
		access.requireOwned(restaurantId, actor);
		String reason = reasonText == null ? null : reasonText.strip();
		if (reason == null || reason.isEmpty() || reason.length() > 500) {
			throw ApiException.validation(List.of(new FieldError("reason", "must be 1 to 500 characters")));
		}
		ReservationRow row = lock(restaurantId, id);
		if (row.status() == ReservationStatus.CANCELLED) {
			return OwnerReservationView.of(row);
		}
		requireConfirmed(row, "cancelled");
		Instant now = clock.instant();
		if (!now.isBefore(row.startsAt())) {
			throw new ApiException(ErrorCode.CANCELLATION_WINDOW_PASSED,
					"A reservation can be cancelled by the restaurant only before it starts.");
		}
		return transition(actor, row, ReservationStatus.CANCELLED, CancelledBy.RESTAURANT, reason,
				AuditAction.RESERVATION_CANCELLED);
	}

	@Transactional
	public OwnerReservationView complete(Actor actor, UUID restaurantId, UUID id) {
		return afterStart(actor, restaurantId, id, ReservationStatus.COMPLETED, AuditAction.RESERVATION_COMPLETED);
	}

	@Transactional
	public OwnerReservationView noShow(Actor actor, UUID restaurantId, UUID id) {
		return afterStart(actor, restaurantId, id, ReservationStatus.NO_SHOW, AuditAction.RESERVATION_NO_SHOW);
	}

	private OwnerReservationView afterStart(Actor actor, UUID restaurantId, UUID id, ReservationStatus target,
			AuditAction action) {
		access.requireOwned(restaurantId, actor);
		ReservationRow row = lock(restaurantId, id);
		if (row.status() == target) {
			return OwnerReservationView.of(row); // repeating the same action changes nothing (SPEC-003 §9.1 #9)
		}
		requireConfirmed(row, target == ReservationStatus.COMPLETED ? "completed" : "marked as no-show");
		if (clock.instant().isBefore(row.startsAt())) {
			throw new ApiException(ErrorCode.INVALID_STATUS_TRANSITION,
					"A reservation can be completed or marked as no-show only after it starts.");
		}
		return transition(actor, row, target, null, null, action);
	}

	private ReservationRow lock(UUID restaurantId, UUID id) {
		return reservations.findForRestaurant(restaurantId, id, true).orElseThrow(ApiException::notFound);
	}

	private static void requireConfirmed(ReservationRow row, String action) {
		if (row.status() != ReservationStatus.CONFIRMED) {
			throw new ApiException(ErrorCode.INVALID_STATUS_TRANSITION,
					"A reservation in status " + row.status() + " cannot be " + action + ".");
		}
	}

	private OwnerReservationView transition(Actor actor, ReservationRow row, ReservationStatus target,
			CancelledBy cancelledBy, String reason, AuditAction action) {
		Instant now = clock.instant();
		reservations.changeStatus(row.id(), target, cancelledBy, reason, now, actor.userId());
		Map<String, Object> details = new HashMap<>();
		details.put("from", row.status().name());
		details.put("to", target.name());
		if (reason != null) {
			details.put("reason", reason);
		}
		audit.record(actor, action, TARGET, row.id(), row.restaurantId(), details);
		return OwnerReservationView.of(reservations.findForRestaurant(row.restaurantId(), row.id(), false).orElseThrow());
	}
}
