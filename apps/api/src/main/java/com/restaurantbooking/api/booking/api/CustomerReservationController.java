package com.restaurantbooking.api.booking.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.net.URI;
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
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.booking.application.BookingViews.CustomerReservationView;
import com.restaurantbooking.api.booking.application.ReservationService;
import com.restaurantbooking.api.booking.application.ReservationService.CreateInput;
import com.restaurantbooking.api.booking.application.ReservationService.Created;
import com.restaurantbooking.api.booking.application.ReservationService.ReasonInput;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.QueryParams;

import jakarta.servlet.http.HttpServletRequest;

/** Customer reservations (FR-011, FR-012, FR-013, SPEC-003 §3.2). The CUSTOMER role is required by security config. */
@RestController
public class CustomerReservationController {

	private static final Set<String> LIST_PARAMS = Set.of("scope", "page", "size");

	private final ReservationService reservations;

	public CustomerReservationController(ReservationService reservations) {
		this.reservations = reservations;
	}

	@ApiDoc(value = "Book a table; repeating an Idempotency-Key returns the first booking", success = { 201, 200 }, errors = { 409, 422 })
	@PostMapping("/api/v1/restaurants/{slug}/reservations")
	ResponseEntity<CustomerReservationView> create(@AuthenticationPrincipal Jwt jwt, @PathVariable String slug,
			@RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey,
			@RequestBody(required = false) CreateInput body) {
		Created created = reservations.create(Actor.of(jwt), slug, body, idempotencyKey);
		if (created.replay()) {
			return ResponseEntity.ok(created.reservation());
		}
		return ResponseEntity.created(URI.create("/api/v1/me/reservations/" + created.reservation().id()))
				.body(created.reservation());
	}

	@ApiDoc(value = "List the customer's own reservations", query = { "scope", "page", "size" })
	@GetMapping("/api/v1/me/reservations")
	PageResponse<CustomerReservationView> list(@AuthenticationPrincipal Jwt jwt, HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), LIST_PARAMS);
		String scope = params.string("scope");
		if (scope != null && !scope.equals("upcoming") && !scope.equals("past")) {
			params.error("scope", "must be upcoming or past");
		}
		int page = params.page();
		int size = params.size();
		params.validate();
		return reservations.list(Actor.of(jwt), !"past".equals(scope), page, size);
	}

	@ApiDoc("Read one of the customer's reservations")
	@GetMapping("/api/v1/me/reservations/{id}")
	CustomerReservationView get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return reservations.get(Actor.of(jwt), id);
	}

	@ApiDoc(value = "Cancel one of the customer's reservations", errors = 409)
	@PostMapping("/api/v1/me/reservations/{id}/cancel")
	CustomerReservationView cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@RequestBody(required = false) ReasonInput body) {
		return reservations.cancel(Actor.of(jwt), id, body);
	}
}
