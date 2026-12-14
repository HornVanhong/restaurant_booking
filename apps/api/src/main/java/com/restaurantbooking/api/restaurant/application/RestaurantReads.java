package com.restaurantbooking.api.restaurant.application;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import com.restaurantbooking.api.restaurant.application.RestaurantViews.CuisineView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.ImageRef;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OwnerView;

/** Batch lookups for lists, one query per kind instead of one per restaurant (SPEC-002 §7). */
@Component
class RestaurantReads {

	private final NamedParameterJdbcTemplate jdbc;

	RestaurantReads(NamedParameterJdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	Map<UUID, List<CuisineView>> cuisines(Collection<UUID> restaurantIds) {
		Map<UUID, List<CuisineView>> result = new HashMap<>();
		if (restaurantIds.isEmpty()) {
			return result;
		}
		jdbc.query("""
				SELECT rc.restaurant_id, c.id, c.slug, c.name_en, c.name_km
				FROM restaurant_cuisines rc JOIN cuisines c ON c.id = rc.cuisine_id
				WHERE rc.restaurant_id IN (:ids) ORDER BY lower(c.name_en), c.id
				""", Map.of("ids", restaurantIds), rs -> {
			result.computeIfAbsent(rs.getObject("restaurant_id", UUID.class), k -> new ArrayList<>())
					.add(new CuisineView(rs.getObject("id", UUID.class), rs.getString("slug"), rs.getString("name_en"),
							rs.getString("name_km")));
		});
		return result;
	}

	Map<UUID, ImageRef> covers(Collection<UUID> restaurantIds) {
		Map<UUID, ImageRef> result = new HashMap<>();
		if (restaurantIds.isEmpty()) {
			return result;
		}
		jdbc.query("SELECT restaurant_id, storage_key, alt_text FROM restaurant_images "
				+ "WHERE is_cover AND restaurant_id IN (:ids)", Map.of("ids", restaurantIds),
				rs -> {
					result.put(rs.getObject("restaurant_id", UUID.class),
							ImageRef.of(rs.getString("storage_key"), rs.getString("alt_text")));
				});
		return result;
	}

	ImageRef cover(UUID restaurantId) {
		return covers(List.of(restaurantId)).get(restaurantId);
	}

	Map<UUID, List<OwnerView>> owners(Collection<UUID> restaurantIds) {
		Map<UUID, List<OwnerView>> result = new HashMap<>();
		if (restaurantIds.isEmpty()) {
			return result;
		}
		jdbc.query("""
				SELECT m.restaurant_id, u.id, u.display_name, u.email
				FROM restaurant_memberships m JOIN users u ON u.id = m.user_id
				WHERE m.restaurant_id IN (:ids) ORDER BY m.created_at, u.id
				""", Map.of("ids", restaurantIds), rs -> {
			result.computeIfAbsent(rs.getObject("restaurant_id", UUID.class), k -> new ArrayList<>())
					.add(new OwnerView(rs.getObject("id", UUID.class), rs.getString("display_name"), rs.getString("email")));
		});
		return result;
	}
}
