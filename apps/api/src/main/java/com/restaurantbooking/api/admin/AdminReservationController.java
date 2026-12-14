package com.restaurantbooking.api.admin;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.admin.AdminReservationService.AdminReservationView;
import com.restaurantbooking.api.admin.Reasons.ReasonInput;
import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.Dates;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.QueryParams;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/admin/reservations")
class AdminReservationController {

	private final AdminReservationService reservations;

	AdminReservationController(AdminReservationService reservations) {
		this.reservations = reservations;
	}

	@ApiDoc(value = "List reservations of all restaurants", query = { "from", "to", "status", "restaurantId", "reference", "page", "size" })
	@GetMapping
	PageResponse<AdminReservationView> list(HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(),
				Set.of("from", "to", "status", "restaurantId", "reference", "page", "size"));
		LocalDate from = Dates.parse(params, "from");
		LocalDate to = Dates.parse(params, "to");
		ReservationStatus status = params.enumValue("status", ReservationStatus.class);
		UUID restaurantId = params.uuid("restaurantId");
		String reference = params.string("reference", 1, 20);
		int page = params.page();
		int size = params.size();
		params.validate();
		return reservations.list(from, to, status, restaurantId,
				reference == null ? null : reference.strip().toUpperCase(Locale.ROOT), page, size);
	}

	@ApiDoc(value = "Cancel a confirmed reservation that has not started", errors = 409)
	@PostMapping("/{id}/cancel")
	AdminReservationView cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody ReasonInput body) {
		return reservations.cancel(Actor.of(jwt), id, Reasons.require(body));
	}
}
