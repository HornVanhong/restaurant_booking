package com.restaurantbooking.api.audit;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Append-only audit log (NFR-008). {@link #record} joins the caller's transaction, so an event exists exactly when
 * its change was committed. Callers pass field names and reasons only, never personal data or secrets.
 */
@Service
public class AuditLog {

	private final NamedParameterJdbcTemplate jdbc;
	private final JsonMapper json;
	private final Clock clock;

	public AuditLog(NamedParameterJdbcTemplate jdbc, JsonMapper json, Clock clock) {
		this.jdbc = jdbc;
		this.json = json;
		this.clock = clock;
	}

	@Transactional(propagation = Propagation.MANDATORY)
	public void record(Actor actor, AuditAction action, String targetType, UUID targetId, UUID restaurantId,
			Map<String, ?> details) {
		jdbc.update("""
				INSERT INTO audit_events (id, occurred_at, actor_user_id, actor_role, action, target_type, target_id,
				                          restaurant_id, details)
				VALUES (:id, :at, :actor, :role, :action, :targetType, :targetId, :restaurantId, CAST(:details AS jsonb))
				""", new MapSqlParameterSource()
				.addValue("id", UUID.randomUUID())
				.addValue("at", Timestamp.from(clock.instant()))
				.addValue("actor", actor.userId())
				.addValue("role", actor.role())
				.addValue("action", action.name())
				.addValue("targetType", targetType)
				.addValue("targetId", targetId)
				.addValue("restaurantId", restaurantId)
				.addValue("details", json.writeValueAsString(details == null ? Map.of() : details)));
	}

	@Transactional(readOnly = true)
	public PageResponse<AuditEventView> find(UUID restaurantId, AuditAction action, int page, int size) {
		StringBuilder where = new StringBuilder(" WHERE true");
		MapSqlParameterSource params = new MapSqlParameterSource().addValue("limit", size)
				.addValue("offset", (long) page * size);
		if (restaurantId != null) {
			where.append(" AND restaurant_id = :restaurantId");
			params.addValue("restaurantId", restaurantId);
		}
		if (action != null) {
			where.append(" AND action = :action");
			params.addValue("action", action.name());
		}
		Long total = jdbc.queryForObject("SELECT count(*) FROM audit_events" + where, params, Long.class);
		List<AuditEventView> items = new ArrayList<>(jdbc.query("""
				SELECT id, occurred_at, actor_user_id, actor_role, action, target_type, target_id, restaurant_id,
				       details::text AS details
				FROM audit_events""" + where + " ORDER BY occurred_at DESC, id LIMIT :limit OFFSET :offset", params,
				(rs, n) -> new AuditEventView(rs.getObject("id", UUID.class), rs.getTimestamp("occurred_at").toInstant(),
						rs.getObject("actor_user_id", UUID.class), rs.getString("actor_role"), rs.getString("action"),
						rs.getString("target_type"), rs.getObject("target_id", UUID.class),
						rs.getObject("restaurant_id", UUID.class),
						json.readValue(rs.getString("details"), new TypeReference<Map<String, Object>>() {
						}))));
		return PageResponse.of(items, page, size, total == null ? 0 : total);
	}

	public record AuditEventView(UUID id, Instant occurredAt, UUID actorUserId, String actorRole, String action,
			String targetType, UUID targetId, UUID restaurantId, Map<String, Object> details) {
	}
}
