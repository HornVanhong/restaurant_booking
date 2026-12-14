package com.restaurantbooking.api.booking.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Dining tables (FR-009). Every lookup is scoped by restaurant id, which callers tenant-check first. */
@Repository
public class DiningTableRepository {

	public record TableRow(UUID id, UUID restaurantId, String label, int minCapacity, int capacity, String area,
			boolean active, Instant createdAt, Instant updatedAt) {
	}

	private static final String COLUMNS = "id, restaurant_id, label, min_capacity, capacity, area, active, created_at, updated_at";

	private final NamedParameterJdbcTemplate jdbc;

	public DiningTableRepository(NamedParameterJdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public List<TableRow> list(UUID restaurantId) {
		return jdbc.query("SELECT " + COLUMNS + " FROM dining_tables WHERE restaurant_id = :r ORDER BY lower(label), id",
				new MapSqlParameterSource("r", restaurantId), DiningTableRepository::map);
	}

	public Optional<TableRow> find(UUID restaurantId, UUID tableId) {
		return jdbc.query("SELECT " + COLUMNS + " FROM dining_tables WHERE restaurant_id = :r AND id = :id",
				new MapSqlParameterSource("r", restaurantId).addValue("id", tableId), DiningTableRepository::map)
				.stream().findFirst();
	}

	public int count(UUID restaurantId) {
		Integer n = jdbc.queryForObject("SELECT count(*) FROM dining_tables WHERE restaurant_id = :r",
				new MapSqlParameterSource("r", restaurantId), Integer.class);
		return n == null ? 0 : n;
	}

	public boolean labelTaken(UUID restaurantId, String label, UUID exceptId) {
		Boolean taken = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM dining_tables WHERE restaurant_id = :r "
				+ "AND lower(label) = lower(:label) AND (CAST(:except AS uuid) IS NULL OR id <> :except))",
				new MapSqlParameterSource("r", restaurantId).addValue("label", label).addValue("except", exceptId),
				Boolean.class);
		return Boolean.TRUE.equals(taken);
	}

	public boolean anyActive(UUID restaurantId) {
		Boolean any = jdbc.queryForObject(
				"SELECT EXISTS (SELECT 1 FROM dining_tables WHERE restaurant_id = :r AND active)",
				new MapSqlParameterSource("r", restaurantId), Boolean.class);
		return Boolean.TRUE.equals(any);
	}

	/** Whether any reservation, in any status, has ever used the table (FR-009: no hard delete then). */
	public boolean referenced(UUID tableId) {
		Boolean used = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM reservations WHERE table_id = :t)",
				new MapSqlParameterSource("t", tableId), Boolean.class);
		return Boolean.TRUE.equals(used);
	}

	public void insert(TableRow t) {
		jdbc.update("INSERT INTO dining_tables (" + COLUMNS + ", version) VALUES (:id, :r, :label, :min, :cap, :area, "
				+ ":active, :created, :updated, 0)", params(t));
	}

	public void update(TableRow t) {
		jdbc.update("UPDATE dining_tables SET label = :label, min_capacity = :min, capacity = :cap, area = :area, "
				+ "active = :active, updated_at = :updated, version = version + 1 WHERE id = :id AND restaurant_id = :r",
				params(t));
	}

	public void delete(UUID restaurantId, UUID tableId) {
		jdbc.update("DELETE FROM dining_tables WHERE id = :id AND restaurant_id = :r",
				new MapSqlParameterSource("r", restaurantId).addValue("id", tableId));
	}

	private static MapSqlParameterSource params(TableRow t) {
		return new MapSqlParameterSource("id", t.id()).addValue("r", t.restaurantId()).addValue("label", t.label())
				.addValue("min", t.minCapacity()).addValue("cap", t.capacity()).addValue("area", t.area())
				.addValue("active", t.active()).addValue("created", Timestamp.from(t.createdAt()))
				.addValue("updated", Timestamp.from(t.updatedAt()));
	}

	private static TableRow map(ResultSet rs, int n) throws SQLException {
		return new TableRow(rs.getObject("id", UUID.class), rs.getObject("restaurant_id", UUID.class),
				rs.getString("label"), rs.getInt("min_capacity"), rs.getInt("capacity"), rs.getString("area"),
				rs.getBoolean("active"), rs.getTimestamp("created_at").toInstant(),
				rs.getTimestamp("updated_at").toInstant());
	}
}
