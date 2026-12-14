package com.restaurantbooking.api.identity.infrastructure;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.restaurantbooking.api.identity.domain.User;

public interface UserRepository extends JpaRepository<User, UUID> {

	Optional<User> findByEmail(String normalizedEmail);

	boolean existsByEmail(String normalizedEmail);
}
