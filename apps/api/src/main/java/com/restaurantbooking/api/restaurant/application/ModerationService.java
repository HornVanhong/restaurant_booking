package com.restaurantbooking.api.restaurant.application;

import java.sql.Timestamp;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.AdminRestaurantSummary;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.AdminRestaurantView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OwnerRestaurantView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.ProvinceView;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;
import com.restaurantbooking.api.restaurant.infrastructure.RestaurantRepository;

/**
 * Administrator review of listings (FR-020). Each transition locks the restaurant row, so two administrators acting
 * at once are serialised and the second sees the new status ({@code 409 INVALID_STATUS_TRANSITION}).
 */
@Service
public class ModerationService {

	private final RestaurantRepository restaurants;
	private final RestaurantReads reads;
	private final NamedParameterJdbcTemplate jdbc;
	private final AuditLog audit;
	private final Clock clock;

	ModerationService(RestaurantRepository restaurants, RestaurantReads reads, NamedParameterJdbcTemplate jdbc,
			AuditLog audit, Clock clock) {
		this.restaurants = restaurants;
		this.reads = reads;
		this.jdbc = jdbc;
		this.audit = audit;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public PageResponse<AdminRestaurantSummary> list(RestaurantStatus status, String q, int page, int size) {
		StringBuilder where = new StringBuilder(" WHERE true");
		MapSqlParameterSource params = new MapSqlParameterSource().addValue("limit", size)
				.addValue("offset", (long) page * size);
		if (status != null) {
			where.append(" AND r.status = :status");
			params.addValue("status", status.name());
		}
		if (q != null) {
			where.append(" AND lower(r.name) LIKE '%' || lower(:q) || '%' ESCAPE '\\'");
			params.addValue("q", PublicRestaurantQuery.escapeLike(q));
		}
		Long total = jdbc.queryForObject("SELECT count(*) FROM restaurants r" + where, params, Long.class);
		record Row(UUID id, String slug, String name, String status, String province, Timestamp created,
				Timestamp updated) {
		}
		List<Row> rows = jdbc.query("SELECT r.id, r.slug, r.name, r.status, r.province, r.created_at, r.updated_at "
				+ "FROM restaurants r" + where + " ORDER BY r.created_at, r.id LIMIT :limit OFFSET :offset", params,
				(rs, n) -> new Row(rs.getObject("id", UUID.class), rs.getString("slug"), rs.getString("name"),
						rs.getString("status"), rs.getString("province"), rs.getTimestamp("created_at"),
						rs.getTimestamp("updated_at")));
		var owners = reads.owners(rows.stream().map(Row::id).toList());
		List<AdminRestaurantSummary> items = rows.stream()
				.map(r -> new AdminRestaurantSummary(r.id(), r.slug(), r.name(), RestaurantStatus.valueOf(r.status()),
						ProvinceView.of(r.province()), r.created().toInstant(), r.updated().toInstant(),
						owners.getOrDefault(r.id(), List.of())))
				.toList();
		return PageResponse.of(items, page, size, total == null ? 0 : total);
	}

	@Transactional(readOnly = true)
	public AdminRestaurantView get(UUID id) {
		return view(restaurants.findById(id).orElseThrow(ApiException::notFound));
	}

	@Transactional
	public AdminRestaurantView approve(Actor actor, UUID id) {
		return transition(actor, id, AuditAction.RESTAURANT_APPROVED, null, r -> r.approve(clock.instant()));
	}

	@Transactional
	public AdminRestaurantView reject(Actor actor, UUID id, String reason) {
		return transition(actor, id, AuditAction.RESTAURANT_REJECTED, reason, r -> r.reject(reason, clock.instant()));
	}

	@Transactional
	public AdminRestaurantView suspend(Actor actor, UUID id, String reason) {
		return transition(actor, id, AuditAction.RESTAURANT_SUSPENDED, reason, r -> r.suspend(reason, clock.instant()));
	}

	@Transactional
	public AdminRestaurantView reinstate(Actor actor, UUID id) {
		return transition(actor, id, AuditAction.RESTAURANT_REINSTATED, null, r -> r.reinstate(clock.instant()));
	}

	private AdminRestaurantView transition(Actor actor, UUID id, AuditAction action, String reason,
			Consumer<Restaurant> change) {
		Restaurant restaurant = restaurants.findByIdForUpdate(id).orElseThrow(ApiException::notFound);
		RestaurantStatus from = restaurant.getStatus();
		change.accept(restaurant);
		restaurants.flush();
		audit.record(actor, action, OwnerRestaurantService.TARGET, id, id, reason == null
				? Map.of("from", from.name(), "to", restaurant.getStatus().name())
				: Map.of("from", from.name(), "to", restaurant.getStatus().name(), "reason", reason));
		return view(restaurant);
	}

	private AdminRestaurantView view(Restaurant r) {
		return new AdminRestaurantView(OwnerRestaurantView.of(r, reads.cover(r.getId())), r.getApprovedAt(),
				reads.owners(List.of(r.getId())).getOrDefault(r.getId(), List.of()));
	}
}
