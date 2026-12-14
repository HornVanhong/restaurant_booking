package com.restaurantbooking.api.restaurant.infrastructure;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.restaurantbooking.api.restaurant.domain.Cuisine;

public interface CuisineRepository extends JpaRepository<Cuisine, UUID> {

	@Query("select c from Cuisine c order by lower(c.nameEn), c.id")
	List<Cuisine> findAllSorted();

	@Query("select count(c) > 0 from Cuisine c where lower(c.nameEn) = lower(:name) and c.id <> :exceptId")
	boolean nameEnTaken(String name, UUID exceptId);

	@Query("select count(c) > 0 from Cuisine c where lower(c.nameKm) = lower(:name) and c.id <> :exceptId")
	boolean nameKmTaken(String name, UUID exceptId);

	@Query("select c.slug from Cuisine c where c.slug = :base or c.slug like concat(:base, '-%')")
	List<String> findSlugsStartingWith(String base);
}
