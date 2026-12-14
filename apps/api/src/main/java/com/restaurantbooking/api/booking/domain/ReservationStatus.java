package com.restaurantbooking.api.booking.domain;

/** Reservation lifecycle of D-005. Every state except CONFIRMED is final. */
public enum ReservationStatus {
	CONFIRMED, CANCELLED, COMPLETED, NO_SHOW
}
