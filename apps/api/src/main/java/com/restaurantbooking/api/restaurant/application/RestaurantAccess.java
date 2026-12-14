package com.restaurantbooking.api.restaurant.application;

import java.util.UUID;

import org.springframework.stereotype.Component;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.infrastructure.RestaurantRepository;

/**
 * The single tenant check for owner operations (FR-006, NFR-001, SPEC-002 §2.2). A restaurant the caller is not a
 * member of is reported exactly like one that does not exist.
 */
@Component
public class RestaurantAccess {

	private final RestaurantRepository restaurants;

	RestaurantAccess(RestaurantRepository restaurants) {
		this.restaurants = restaurants;
	}

	public Restaurant requireOwned(UUID restaurantId, Actor actor) {
		return restaurants.findOwned(restaurantId, actor.userId()).orElseThrow(ApiException::notFound);
	}

	/** Same check, holding a row lock until commit: serialises limit checks such as the image count. */
	public Restaurant requireOwnedForUpdate(UUID restaurantId, Actor actor) {
		return restaurants.findOwnedForUpdate(restaurantId, actor.userId()).orElseThrow(ApiException::notFound);
	}
}
