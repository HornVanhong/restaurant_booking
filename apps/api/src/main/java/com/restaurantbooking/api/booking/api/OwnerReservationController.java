package com.restaurantbooking.api.booking.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.net.URI;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.booking.application.BookingViews.OwnerReservationView;
import com.restaurantbooking.api.booking.application.OwnerBookingService;
import com.restaurantbooking.api.booking.application.OwnerBookingService.Created;
import com.restaurantbooking.api.booking.application.OwnerBookingService.OwnerBookingInput;
import com.restaurantbooking.api.booking.application.OwnerReservationService;
import com.restaurantbooking.api.booking.application.ReservationService.ReasonInput;
import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.common.web.Dates;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.QueryParams;

import jakarta.servlet.http.HttpServletRequest;

/** Owner reservation operations (FR-014, SPEC-003 §3.1) and owner-entered bookings (FR-034, SPEC-010 §3). */
@RestController
@RequestMapping("/api/v1/owner/restaurants/{id}/reservations")
public class OwnerReservationController {

	private static final Set<String> LIST_PARAMS = Set.of("from", "to", "status", "page", "size");

	private final OwnerReservationService reservations;
	private final OwnerBookingService bookings;

	public OwnerReservationController(OwnerReservationService reservations, OwnerBookingService bookings) {
		this.reservations = reservations;
		this.bookings = bookings;
	}

	@ApiDoc(value = "Enter a phone or walk-in booking; repeating an Idempotency-Key returns the first booking",
			success = { 201, 200 }, errors = { 409, 422 })
	@PostMapping
	ResponseEntity<OwnerReservationView> create(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey,
			@RequestBody(required = false) OwnerBookingInput body) {
		Created created = bookings.create(Actor.of(jwt), id, body, idempotencyKey);
		if (created.replay()) {
			return ResponseEntity.ok(created.reservation());
		}
		return ResponseEntity.created(URI.create("/api/v1/owner/restaurants/" + id + "/reservations/"
				+ created.reservation().id())).body(created.reservation());
	}

	@ApiDoc(value = "List a restaurant's reservations", query = { "from", "to", "status", "page", "size" })
	@GetMapping
	PageResponse<OwnerReservationView> list(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), LIST_PARAMS);
		LocalDate from = Dates.parse(params, "from");
		LocalDate to = Dates.parse(params, "to");
		Set<ReservationStatus> statuses = EnumSet.noneOf(ReservationStatus.class);
		String status = params.string("status");
		if (status != null) {
			for (String part : status.split(",", -1)) {
				try {
					statuses.add(ReservationStatus.valueOf(part));
				}
				catch (IllegalArgumentException ex) {
					params.error("status", "must be one or more of CONFIRMED, CANCELLED, COMPLETED, NO_SHOW");
					break;
				}
			}
		}
		int page = params.page();
		int size = params.size();
		params.validate();
		return reservations.list(Actor.of(jwt), id, from, to, statuses, page, size);
	}

	@ApiDoc("Read a reservation")
	@GetMapping("/{reservationId}")
	OwnerReservationView get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID reservationId) {
		return reservations.get(Actor.of(jwt), id, reservationId);
	}

	@ApiDoc(value = "Cancel a reservation with a reason", errors = 409)
	@PostMapping("/{reservationId}/cancel")
	OwnerReservationView cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@PathVariable UUID reservationId, @RequestBody(required = false) ReasonInput body) {
		return reservations.cancel(Actor.of(jwt), id, reservationId, body == null ? null : body.reason());
	}

	@ApiDoc(value = "Mark a reservation completed", errors = 409)
	@PostMapping("/{reservationId}/complete")
	OwnerReservationView complete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@PathVariable UUID reservationId) {
		return reservations.complete(Actor.of(jwt), id, reservationId);
	}

	@ApiDoc(value = "Record that the guest did not come", errors = 409)
	@PostMapping("/{reservationId}/no-show")
	OwnerReservationView noShow(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@PathVariable UUID reservationId) {
		return reservations.noShow(Actor.of(jwt), id, reservationId);
	}
}
