package com.restaurantbooking.api.booking.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.time.LocalDate;
import java.util.Set;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.booking.application.AvailabilityService;
import com.restaurantbooking.api.booking.application.BookingViews.AvailabilityView;
import com.restaurantbooking.api.common.web.Dates;
import com.restaurantbooking.api.common.web.QueryParams;
import com.restaurantbooking.api.restaurant.domain.BookingSettings;

import jakarta.servlet.http.HttpServletRequest;

/** Public availability lookup (FR-010, SPEC-003 §3.3). */
@RestController
public class PublicAvailabilityController {

	private static final Set<String> PARAMS = Set.of("date", "partySize");

	private final AvailabilityService availability;

	public PublicAvailabilityController(AvailabilityService availability) {
		this.availability = availability;
	}

	@ApiDoc(value = "Times with a free table on a date", query = { "date*", "partySize*" })
	@GetMapping("/api/v1/restaurants/{slug}/availability")
	AvailabilityView availability(@PathVariable String slug, HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), PARAMS);
		LocalDate date = Dates.parse(params, "date");
		if (date == null && params.string("date") == null) {
			params.error("date", "is required");
		}
		int partySize = params.integer("partySize", 0, 1, BookingSettings.MAX_PARTY_SIZE);
		if (params.string("partySize") == null) {
			params.error("partySize", "is required");
		}
		params.validate();
		return availability.availability(slug, date, partySize);
	}
}
