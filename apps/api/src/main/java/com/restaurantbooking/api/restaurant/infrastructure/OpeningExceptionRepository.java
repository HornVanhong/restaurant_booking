package com.restaurantbooking.api.restaurant.infrastructure;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.restaurantbooking.api.restaurant.domain.OpeningException;

public interface OpeningExceptionRepository extends JpaRepository<OpeningException, UUID> {

	Optional<OpeningException> findByRestaurantIdAndDate(UUID restaurantId, LocalDate date);

	@Query("select e from OpeningException e where e.restaurantId = :restaurantId and e.date >= :from and e.date <= :to "
			+ "order by e.date")
	List<OpeningException> findBetween(UUID restaurantId, LocalDate from, LocalDate to);
}
