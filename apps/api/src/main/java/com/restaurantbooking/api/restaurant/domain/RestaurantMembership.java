package com.restaurantbooking.api.restaurant.domain;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Grants a user access to one restaurant (D-007). MVP has only the {@code OWNER} role. */
@Entity
@Table(name = "restaurant_memberships")
public class RestaurantMembership {

	public static final String OWNER = "OWNER";

	@Id
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "restaurant_id", nullable = false)
	private UUID restaurantId;

	@Column(nullable = false, length = 20)
	private String role;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected RestaurantMembership() {
	}

	public RestaurantMembership(UUID userId, UUID restaurantId, Instant now) {
		this.id = UUID.randomUUID();
		this.userId = userId;
		this.restaurantId = restaurantId;
		this.role = OWNER;
		this.createdAt = now;
	}

	public UUID getUserId() {
		return userId;
	}

	public UUID getRestaurantId() {
		return restaurantId;
	}
}
