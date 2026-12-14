package com.restaurantbooking.api.menu;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface MenuItemRepository extends JpaRepository<MenuItem, UUID> {

	@Query("select i from MenuItem i where i.restaurantId = :restaurantId order by i.position, i.id")
	List<MenuItem> findByRestaurant(UUID restaurantId);

	@Query("select i from MenuItem i where i.sectionId = :sectionId order by i.position, i.id")
	List<MenuItem> findBySection(UUID sectionId);

	Optional<MenuItem> findByIdAndRestaurantId(UUID id, UUID restaurantId);

	long countByRestaurantId(UUID restaurantId);

	@Query("select coalesce(max(i.position), -1) from MenuItem i where i.sectionId = :sectionId")
	int maxPosition(UUID sectionId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("delete from MenuItem i where i.sectionId = :sectionId")
	int deleteBySection(UUID sectionId);
}
