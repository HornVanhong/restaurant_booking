package com.restaurantbooking.api.restaurant.domain;

/** Listing lifecycle of SPEC-002 §2.3 (FR-020, D-003). Only {@link #APPROVED} is public. */
public enum RestaurantStatus {
	DRAFT, PENDING_REVIEW, APPROVED, REJECTED, SUSPENDED
}
