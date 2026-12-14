package com.restaurantbooking.api.admin;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.common.web.Dates;
import com.restaurantbooking.api.common.web.PlatformTime;
import com.restaurantbooking.api.common.web.QueryParams;
import com.restaurantbooking.api.identity.domain.Role;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;

import jakarta.servlet.http.HttpServletRequest;

/** Platform counts (FR-024, SPEC-006 §2.8). Aggregates only: no names, emails or ids. */
@RestController
class AdminStatisticsController {

	private final NamedParameterJdbcTemplate jdbc;

	AdminStatisticsController(NamedParameterJdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	record Statistics(LocalDate from, LocalDate to, Map<String, Long> users, Map<String, Long> restaurants,
			Map<String, Long> reservations) {
	}

	/** One snapshot, so the three sets of counts belong to the same moment. */
	@ApiDoc(value = "Platform counts, for all time or a date range", query = { "from", "to" })
	@GetMapping("/api/v1/admin/statistics")
	@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
	public Statistics statistics(HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), Set.of("from", "to"));
		LocalDate from = Dates.parse(params, "from");
		LocalDate to = Dates.parse(params, "to");
		if ((params.string("from") == null) != (params.string("to") == null)) {
			params.error(from == null && params.string("from") == null ? "from" : "to", "must be given together");
		}
		if (from != null && to != null && to.isBefore(from)) {
			params.error("to", "must not be before from");
		}
		params.validate();
		MapSqlParameterSource range = new MapSqlParameterSource();
		String created = "";
		// Deleted accounts are no longer users (CR-002).
		String users = " WHERE status <> 'DELETED'";
		String starting = "";
		if (from != null) {
			range.addValue("start", Timestamp.from(PlatformTime.startOf(from)))
					.addValue("end", Timestamp.from(PlatformTime.endOf(to))).addValue("from", from).addValue("to", to);
			created = " WHERE created_at >= :start AND created_at < :end";
			users += " AND created_at >= :start AND created_at < :end";
			// Each reservation on its restaurant's own calendar.
			starting = " WHERE CAST(starts_at AT TIME ZONE time_zone AS date) BETWEEN :from AND :to";
		}
		return new Statistics(from, to,
				counts("SELECT role, count(*) FROM users" + users + " GROUP BY role", range, Role.values()),
				counts("SELECT status, count(*) FROM restaurants" + created + " GROUP BY status", range,
						RestaurantStatus.values()),
				counts("SELECT status, count(*) FROM reservations" + starting + " GROUP BY status", range,
						ReservationStatus.values()));
	}

	/** Every value of the enum, zero included, then {@code total}. */
	private Map<String, Long> counts(String sql, MapSqlParameterSource params, Enum<?>[] keys) {
		Map<String, Long> result = new LinkedHashMap<>();
		List.of(keys).forEach(k -> result.put(k.name(), 0L));
		jdbc.query(sql, params, rs -> {
			result.put(rs.getString(1), rs.getLong(2));
		});
		result.put("total", result.values().stream().mapToLong(Long::longValue).sum());
		return result;
	}
}
