package com.restaurantbooking.api.menu;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MenuSectionRepository extends JpaRepository<MenuSection, UUID> {

	@Query("select s from MenuSection s where s.restaurantId = :restaurantId order by s.position, s.id")
	List<MenuSection> findOrdered(UUID restaurantId);

	Optional<MenuSection> findByIdAndRestaurantId(UUID id, UUID restaurantId);

	long countByRestaurantId(UUID restaurantId);

	@Query("select coalesce(max(s.position), -1) from MenuSection s where s.restaurantId = :restaurantId")
	int maxPosition(UUID restaurantId);
}
