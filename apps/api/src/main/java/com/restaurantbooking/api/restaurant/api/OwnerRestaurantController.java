package com.restaurantbooking.api.restaurant.api;

import java.net.URI;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.OpeningHoursService;
import com.restaurantbooking.api.restaurant.application.OpeningHoursService.ExceptionInput;
import com.restaurantbooking.api.restaurant.application.OpeningHoursService.WeeklyHoursInput;
import com.restaurantbooking.api.restaurant.application.OwnerRestaurantService;
import com.restaurantbooking.api.restaurant.application.RestaurantInput;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.ExceptionView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OwnerRestaurantSummary;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OwnerRestaurantView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.WeeklyHoursView;

/** Owner endpoints of SPEC-002 §3.1. Every call is tenant-checked in the service layer (FR-006). */
@RestController
@RequestMapping("/api/v1/owner/restaurants")
public class OwnerRestaurantController {

	private final OwnerRestaurantService restaurants;
	private final OpeningHoursService hours;

	public OwnerRestaurantController(OwnerRestaurantService restaurants, OpeningHoursService hours) {
		this.restaurants = restaurants;
		this.hours = hours;
	}

	@GetMapping
	List<OwnerRestaurantSummary> list(@AuthenticationPrincipal Jwt jwt) {
		return restaurants.list(Actor.of(jwt));
	}

	@PostMapping
	ResponseEntity<OwnerRestaurantView> create(@AuthenticationPrincipal Jwt jwt, @RequestBody RestaurantInput body) {
		OwnerRestaurantView created = restaurants.create(Actor.of(jwt), body);
		return ResponseEntity.created(URI.create("/api/v1/owner/restaurants/" + created.id())).body(created);
	}

	@GetMapping("/{id}")
	OwnerRestaurantView get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return restaurants.get(Actor.of(jwt), id);
	}

	@PatchMapping("/{id}")
	OwnerRestaurantView update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody RestaurantInput body) {
		return restaurants.update(Actor.of(jwt), id, body);
	}

	@PostMapping("/{id}/submit")
	OwnerRestaurantView submit(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return restaurants.submit(Actor.of(jwt), id);
	}

	@GetMapping("/{id}/hours")
	WeeklyHoursView weekly(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return hours.weekly(Actor.of(jwt), id);
	}

	@PutMapping("/{id}/hours")
	WeeklyHoursView replaceWeekly(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@RequestBody WeeklyHoursInput body) {
		return hours.replaceWeekly(Actor.of(jwt), id, body);
	}

	@GetMapping("/{id}/hours/exceptions")
	List<ExceptionView> exceptions(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return hours.upcomingExceptions(Actor.of(jwt), id);
	}

	@PutMapping("/{id}/hours/exceptions/{date}")
	ExceptionView putException(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable String date,
			@RequestBody ExceptionInput body) {
		return hours.putException(Actor.of(jwt), id, date, body);
	}

	@DeleteMapping("/{id}/hours/exceptions/{date}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteException(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable String date) {
		hours.deleteException(Actor.of(jwt), id, date);
	}
}
