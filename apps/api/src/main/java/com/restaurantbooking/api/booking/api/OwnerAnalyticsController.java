package com.restaurantbooking.api.booking.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.booking.application.BookingViews.AnalyticsView;
import com.restaurantbooking.api.booking.application.OwnerAnalyticsService;
import com.restaurantbooking.api.common.web.Dates;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.QueryParams;

/** Owner booking analytics (FR-023, SPEC-005 §3.1). The tenant check happens in the service (FR-006). */
@RestController
public class OwnerAnalyticsController {

	private static final Set<String> PARAMS = Set.of("from", "to");

	private final OwnerAnalyticsService analytics;

	public OwnerAnalyticsController(OwnerAnalyticsService analytics) {
		this.analytics = analytics;
	}

	@ApiDoc(value = "Booking figures of a restaurant", query = { "from", "to" })
	@GetMapping("/api/v1/owner/restaurants/{id}/analytics")
	AnalyticsView analytics(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), PARAMS);
		LocalDate from = Dates.parse(params, "from");
		LocalDate to = Dates.parse(params, "to");
		params.validate();
		return analytics.analytics(Actor.of(jwt), id, from, to);
	}
}
