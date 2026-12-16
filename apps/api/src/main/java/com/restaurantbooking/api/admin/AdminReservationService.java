package com.restaurantbooking.api.admin;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.booking.domain.CancelledBy;
import com.restaurantbooking.api.booking.domain.ReservationSource;
import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.AdminFilter;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.ReservationRow;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.PlatformTime;
import com.restaurantbooking.api.notification.AlertEvent;
import com.restaurantbooking.api.notification.NotificationPort;
import com.restaurantbooking.api.restaurant.domain.LocalTimes;

/** Platform-wide reservation monitoring and cancellation (FR-026, FR-027; SPEC-006 §2.6). */
@Service
class AdminReservationService {

	private static final int MAX_RANGE_DAYS = 31;

	private final ReservationRepository reservations;
	private final AuditLog audit;
	private final Clock clock;
	private final NotificationPort notifications;

	AdminReservationService(ReservationRepository reservations, AuditLog audit, Clock clock,
			NotificationPort notifications) {
		this.notifications = notifications;
		this.reservations = reservations;
		this.audit = audit;
		this.clock = clock;
	}

	record RestaurantRef(UUID id, String name, String timeZone) {
	}

	/** The guest's name only: no phone and no notes (SPEC-006 §9.1 #3). */
	record AdminReservationView(UUID id, String reference, RestaurantRef restaurant, Instant startsAt, Instant endsAt,
			LocalDate localDate, String localTime, int partySize, ReservationStatus status, String guestName,
			CancelledBy cancelledBy, ReservationSource source) {

		static AdminReservationView of(ReservationRow r) {
			ZonedDateTime local = r.startsAt().atZone(ZoneId.of(r.timeZone()));
			return new AdminReservationView(r.id(), r.reference(),
					new RestaurantRef(r.restaurantId(), r.restaurantName(), r.timeZone()), r.startsAt(), r.endsAt(),
					local.toLocalDate(), LocalTimes.format(local.toLocalTime()), r.partySize(), r.status(), r.guestName(),
					r.cancelledBy(), r.source());
		}
	}

	/** A search by reference ignores the dates. Otherwise the range is restaurant-local days, today by default. */
	@Transactional(readOnly = true)
	public PageResponse<AdminReservationView> list(LocalDate from, LocalDate to, ReservationStatus status,
			UUID restaurantId, String reference, int page, int size) {
		LocalDate start = null;
		LocalDate end = null;
		if (reference == null) {
			LocalDate today = LocalDate.ofInstant(clock.instant(), PlatformTime.ZONE);
			start = from == null ? (to == null ? today : to) : from;
			end = to == null ? start : to;
			if (end.isBefore(start)) {
				throw ApiException.validation(List.of(new FieldError("to", "must not be before from")));
			}
			if (ChronoUnit.DAYS.between(start, end) >= MAX_RANGE_DAYS) {
				throw ApiException.validation(
						List.of(new FieldError("to", "the range may cover at most " + MAX_RANGE_DAYS + " days")));
			}
		}
		ReservationRepository.Page result = reservations.pageForAdmin(
				new AdminFilter(start, end, status, restaurantId, reference), page, size);
		return PageResponse.of(result.rows().stream().map(AdminReservationView::of).toList(), page, size, result.total());
	}

	@Transactional
	public AdminReservationView cancel(Actor actor, UUID id, String reason) {
		ReservationRow row = reservations.findForAdmin(id, true).orElseThrow(ApiException::notFound);
		if (row.status() == ReservationStatus.CANCELLED) {
			return AdminReservationView.of(row); // repeating changes nothing (D-006)
		}
		Instant now = clock.instant();
		if (row.status() != ReservationStatus.CONFIRMED || !now.isBefore(row.startsAt())) {
			throw new ApiException(ErrorCode.INVALID_STATUS_TRANSITION,
					"Only a confirmed reservation that has not started can be cancelled.");
		}
		reservations.changeStatus(id, ReservationStatus.CANCELLED, CancelledBy.ADMIN, reason, now, actor.userId());
		notifications.reservationChanged(id, AlertEvent.CANCELLED_BY_ADMIN);
		audit.record(actor, AuditAction.RESERVATION_CANCELLED, "RESERVATION", id, row.restaurantId(),
				Map.of("from", row.status().name(), "to", ReservationStatus.CANCELLED.name(), "reason", reason));
		return AdminReservationView.of(reservations.findForAdmin(id, false).orElseThrow());
	}
}
