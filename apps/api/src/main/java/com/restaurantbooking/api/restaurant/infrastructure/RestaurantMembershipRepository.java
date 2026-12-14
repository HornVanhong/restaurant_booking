package com.restaurantbooking.api.restaurant.infrastructure;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.restaurantbooking.api.restaurant.domain.RestaurantMembership;

public interface RestaurantMembershipRepository extends JpaRepository<RestaurantMembership, UUID> {
}
