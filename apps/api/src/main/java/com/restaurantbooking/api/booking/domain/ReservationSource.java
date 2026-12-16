package com.restaurantbooking.api.booking.domain;

/** How a reservation was made (FR-034, SPEC-010): online by a customer, or entered by the owner. */
public enum ReservationSource {
	ONLINE, PHONE, WALK_IN
}
