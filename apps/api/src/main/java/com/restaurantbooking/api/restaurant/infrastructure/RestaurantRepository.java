package com.restaurantbooking.api.restaurant.infrastructure;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;

import jakarta.persistence.LockModeType;

public interface RestaurantRepository extends JpaRepository<Restaurant, UUID> {

	String OWNED = "select r from Restaurant r where r.id = :id and exists "
			+ "(select 1 from RestaurantMembership m where m.restaurantId = r.id and m.userId = :userId)";

	/** Tenant-scoped lookup (FR-006): only restaurants the user is a member of. */
	@Query(OWNED)
	Optional<Restaurant> findOwned(UUID id, UUID userId);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query(OWNED)
	Optional<Restaurant> findOwnedForUpdate(UUID id, UUID userId);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select r from Restaurant r where r.id = :id")
	Optional<Restaurant> findByIdForUpdate(UUID id);

	@Query("select r from Restaurant r where exists "
			+ "(select 1 from RestaurantMembership m where m.restaurantId = r.id and m.userId = :userId) "
			+ "order by r.createdAt desc, r.id")
	List<Restaurant> findAllOwnedBy(UUID userId);

	Optional<Restaurant> findBySlugAndStatus(String slug, RestaurantStatus status);

	@Query("select r.slug from Restaurant r where r.slug = :base or r.slug like concat(:base, '-%')")
	List<String> findSlugsStartingWith(String base);

	@Query("select count(r) > 0 from Restaurant r where r.slug = :slug and r.id <> :exceptId")
	boolean slugTakenByOther(String slug, UUID exceptId);

	/** SPEC-003 §2.9: whether a time-zone change must be refused. */
	@Query(value = "SELECT EXISTS (SELECT 1 FROM reservations WHERE restaurant_id = :id AND status = 'CONFIRMED' "
			+ "AND starts_at >= :now)", nativeQuery = true)
	boolean hasUpcomingReservations(UUID id, java.time.Instant now);

	@Query("select count(r) > 0 from Restaurant r join r.cuisines c where c.id = :cuisineId")
	boolean usesCuisine(UUID cuisineId);
}
