package com.restaurantbooking.api.media;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface RestaurantImageRepository extends JpaRepository<RestaurantImage, UUID> {

	@Query("select i from RestaurantImage i where i.restaurantId = :restaurantId order by i.position, i.createdAt, i.id")
	List<RestaurantImage> findOrdered(UUID restaurantId);

	Optional<RestaurantImage> findByIdAndRestaurantId(UUID id, UUID restaurantId);

	Optional<RestaurantImage> findByStorageKey(String storageKey);

	long countByRestaurantId(UUID restaurantId);

	@Query("select coalesce(max(i.position), -1) from RestaurantImage i where i.restaurantId = :restaurantId")
	int maxPosition(UUID restaurantId);

	/** Two statements (clear, then set) so the one-cover unique index never sees two covers. */
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("update RestaurantImage i set i.cover = false where i.restaurantId = :restaurantId and i.cover = true")
	int clearCover(UUID restaurantId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("update RestaurantImage i set i.cover = true where i.id = :imageId")
	int setCover(UUID imageId);
}
