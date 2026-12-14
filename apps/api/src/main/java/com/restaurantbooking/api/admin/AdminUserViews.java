package com.restaurantbooking.api.admin;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.restaurantbooking.api.identity.domain.AccountStatus;
import com.restaurantbooking.api.identity.domain.Role;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;

/** Account shapes of SPEC-006 §3. No password hash or token ever leaves the server. */
final class AdminUserViews {

	private AdminUserViews() {
	}

	record UserSummary(UUID id, String email, String displayName, Role role, AccountStatus status, Instant createdAt) {
	}

	record UserRestaurant(UUID id, String name, RestaurantStatus status) {
	}

	record UserDetail(UUID id, String email, String displayName, Role role, AccountStatus status, Instant createdAt,
			String phone, String preferredLocale, List<UserRestaurant> restaurants, int upcomingReservations) {
	}

	record CreatedAdmin(UserSummary user, String resetToken, Instant expiresAt) {
	}
}
