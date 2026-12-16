package com.restaurantbooking.api.notification;

/** Reservation changes that send a Telegram alert (FR-016, FR-Q-015). The owner's own actions send none. */
public enum AlertEvent {
	CREATED, CANCELLED_BY_CUSTOMER, CANCELLED_BY_ADMIN
}
