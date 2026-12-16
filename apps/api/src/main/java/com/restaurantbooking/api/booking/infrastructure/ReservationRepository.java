package com.restaurantbooking.api.booking.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.restaurantbooking.api.booking.domain.CancelledBy;
import com.restaurantbooking.api.booking.domain.ReservationSource;
import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.booking.domain.TableAllocator.Block;

/**
 * Reservations (SPEC-003 §4), through JDBC so the service sees the exclusion-constraint error (SQLState 23P01) of
 * each insert and controls row locks. Lookups are always scoped by customer or by restaurant.
 */
@Repository
public class ReservationRepository {

	/** A reservation joined with the restaurant and table data its views need. */
	public record ReservationRow(UUID id, String reference, UUID restaurantId, String restaurantSlug,
			String restaurantName, UUID tableId, String tableLabel, UUID customerUserId, int partySize, Instant startsAt,
			Instant endsAt, String timeZone, ReservationStatus status, String guestName, String guestPhone,
			String notes, String requestHash, CancelledBy cancelledBy, String cancellationReason,
			Instant statusChangedAt, int cancelCutoffMinutes, Instant createdAt, ReservationSource source) {
	}

	/**
	 * An online booking has {@code customerUserId} and source {@code ONLINE}; an owner booking (FR-034) has
	 * {@code createdByUserId} and source {@code PHONE} or {@code WALK_IN} (checked by the database, V7).
	 */
	public record NewReservation(UUID id, String reference, UUID restaurantId, UUID tableId, UUID customerUserId,
			int partySize, Instant startsAt, Instant endsAt, Instant blockedUntil, String timeZone, String guestName,
			String guestPhone, String notes, String idempotencyKey, String requestHash, Instant now,
			ReservationSource source, UUID createdByUserId) {
	}

	/** Reservations and guests of one local date and status. */
	public record DayStatusCount(LocalDate date, ReservationStatus status, long reservations, long guests) {
	}

	private static final String SELECT = """
			SELECT rv.id, rv.reference, rv.restaurant_id, r.slug, r.name, rv.table_id, t.label, rv.customer_user_id,
			       rv.party_size, rv.starts_at, rv.ends_at, rv.time_zone, rv.status, rv.guest_name, rv.guest_phone,
			       rv.notes, rv.request_hash, rv.cancelled_by, rv.cancellation_reason, rv.status_changed_at,
			       r.customer_cancel_cutoff_minutes, rv.created_at, rv.source
			FROM reservations rv
			JOIN restaurants r ON r.id = rv.restaurant_id
			JOIN dining_tables t ON t.id = rv.table_id
			""";

	private final NamedParameterJdbcTemplate jdbc;

	public ReservationRepository(NamedParameterJdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public Optional<ReservationRow> findForCustomer(UUID customerId, UUID id, boolean forUpdate) {
		return one(SELECT + " WHERE rv.id = :id AND rv.customer_user_id = :c" + (forUpdate ? " FOR UPDATE OF rv" : ""),
				new MapSqlParameterSource("id", id).addValue("c", customerId));
	}

	public Optional<ReservationRow> findForRestaurant(UUID restaurantId, UUID id, boolean forUpdate) {
		return one(SELECT + " WHERE rv.id = :id AND rv.restaurant_id = :r" + (forUpdate ? " FOR UPDATE OF rv" : ""),
				new MapSqlParameterSource("id", id).addValue("r", restaurantId));
	}

	/** Not scoped to a customer or restaurant: for administrators only. */
	public Optional<ReservationRow> findForAdmin(UUID id, boolean forUpdate) {
		return one(SELECT + " WHERE rv.id = :id" + (forUpdate ? " FOR UPDATE OF rv" : ""),
				new MapSqlParameterSource("id", id));
	}

	public Optional<ReservationRow> findByIdempotencyKey(UUID customerId, String key) {
		return one(SELECT + " WHERE rv.customer_user_id = :c AND rv.idempotency_key = :k",
				new MapSqlParameterSource("c", customerId).addValue("k", key));
	}

	/** An owner booking (FR-034) by the owner who entered it and its idempotency key. */
	public Optional<ReservationRow> findByOwnerIdempotencyKey(UUID ownerId, String key) {
		return one(SELECT + " WHERE rv.created_by_user_id = :o AND rv.idempotency_key = :k",
				new MapSqlParameterSource("o", ownerId).addValue("k", key));
	}

	/** Periods taken by non-cancelled reservations of a restaurant that overlap {@code [from, to)}. */
	public List<Block> blocks(UUID restaurantId, Instant from, Instant to) {
		return jdbc.query("SELECT table_id, starts_at, blocked_until FROM reservations WHERE restaurant_id = :r "
				+ "AND status <> 'CANCELLED' AND starts_at < :to AND blocked_until > :from",
				new MapSqlParameterSource("r", restaurantId).addValue("from", Timestamp.from(from))
						.addValue("to", Timestamp.from(to)),
				(rs, n) -> new Block(rs.getObject("table_id", UUID.class), rs.getTimestamp("starts_at").toInstant(),
						rs.getTimestamp("blocked_until").toInstant()));
	}

	/** Whether the customer holds a confirmed reservation at the restaurant overlapping {@code [start, end)}. */
	public boolean customerOverlaps(UUID customerId, UUID restaurantId, Instant start, Instant end) {
		Boolean overlaps = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM reservations WHERE customer_user_id = :c "
				+ "AND restaurant_id = :r AND status = 'CONFIRMED' AND starts_at < :end AND ends_at > :start)",
				new MapSqlParameterSource("c", customerId).addValue("r", restaurantId)
						.addValue("start", Timestamp.from(start)).addValue("end", Timestamp.from(end)),
				Boolean.class);
		return Boolean.TRUE.equals(overlaps);
	}

	public int countUpcoming(UUID customerId, Instant now) {
		Integer n = jdbc.queryForObject("SELECT count(*) FROM reservations WHERE customer_user_id = :c "
				+ "AND status = 'CONFIRMED' AND starts_at >= :now",
				new MapSqlParameterSource("c", customerId).addValue("now", Timestamp.from(now)), Integer.class);
		return n == null ? 0 : n;
	}

	public void insert(NewReservation n) {
		jdbc.update("""
				INSERT INTO reservations (id, reference, restaurant_id, table_id, customer_user_id, party_size, starts_at,
				                          ends_at, blocked_until, time_zone, status, guest_name, guest_phone, notes,
				                          idempotency_key, request_hash, source, created_by_user_id, version, created_at,
				                          updated_at)
				VALUES (:id, :ref, :r, :t, :c, :party, :start, :end, :blocked, :zone, 'CONFIRMED', :name, :phone, :notes,
				        :key, :hash, :source, :author, 0, :now, :now)
				""", new MapSqlParameterSource("id", n.id()).addValue("ref", n.reference()).addValue("r", n.restaurantId())
				.addValue("t", n.tableId()).addValue("c", n.customerUserId()).addValue("party", n.partySize())
				.addValue("start", Timestamp.from(n.startsAt())).addValue("end", Timestamp.from(n.endsAt()))
				.addValue("blocked", Timestamp.from(n.blockedUntil())).addValue("zone", n.timeZone())
				.addValue("name", n.guestName()).addValue("phone", n.guestPhone()).addValue("notes", n.notes())
				.addValue("key", n.idempotencyKey()).addValue("hash", n.requestHash())
				.addValue("now", Timestamp.from(n.now())).addValue("source", n.source().name())
				.addValue("author", n.createdByUserId()));
	}

	public void changeStatus(UUID id, ReservationStatus status, CancelledBy cancelledBy, String reason, Instant at,
			UUID byUser) {
		jdbc.update("UPDATE reservations SET status = :status, cancelled_by = :by, cancellation_reason = :reason, "
				+ "status_changed_at = :at, status_changed_by_user_id = :user, updated_at = :at, version = version + 1 "
				+ "WHERE id = :id",
				new MapSqlParameterSource("id", id).addValue("status", status.name())
						.addValue("by", cancelledBy == null ? null : cancelledBy.name()).addValue("reason", reason)
						.addValue("at", Timestamp.from(at)).addValue("user", byUser));
	}

	public record Page(List<ReservationRow> rows, long total) {
	}

	/** Upcoming: confirmed and not started, soonest first. Past: everything else, latest first (SPEC-003 §2.8). */
	public Page pageForCustomer(UUID customerId, boolean upcoming, Instant now, int page, int size) {
		String where = " WHERE rv.customer_user_id = :c AND "
				+ (upcoming ? "(rv.status = 'CONFIRMED' AND rv.starts_at >= :now)"
						: "NOT (rv.status = 'CONFIRMED' AND rv.starts_at >= :now)");
		String order = upcoming ? " ORDER BY rv.starts_at, rv.id" : " ORDER BY rv.starts_at DESC, rv.id";
		MapSqlParameterSource params = new MapSqlParameterSource("c", customerId).addValue("now", Timestamp.from(now));
		return page(where, order, params, page, size);
	}

	public Page pageForRestaurant(UUID restaurantId, Instant from, Instant to, Collection<ReservationStatus> statuses,
			int page, int size) {
		StringBuilder where = new StringBuilder(" WHERE rv.restaurant_id = :r AND rv.starts_at >= :from AND rv.starts_at < :to");
		MapSqlParameterSource params = new MapSqlParameterSource("r", restaurantId)
				.addValue("from", Timestamp.from(from)).addValue("to", Timestamp.from(to));
		if (statuses != null && !statuses.isEmpty()) {
			where.append(" AND rv.status IN (:statuses)");
			params.addValue("statuses", statuses.stream().map(Enum::name).toList());
		}
		return page(where.toString(), " ORDER BY rv.starts_at, rv.id", params, page, size);
	}

	/** Either {@code reference}, or restaurant-local days {@code from}..{@code to}. The other filters are optional. */
	public record AdminFilter(LocalDate from, LocalDate to, ReservationStatus status, UUID restaurantId,
			String reference) {
	}

	public Page pageForAdmin(AdminFilter filter, int page, int size) {
		StringBuilder where = new StringBuilder(" WHERE true");
		MapSqlParameterSource params = new MapSqlParameterSource();
		if (filter.reference() != null) {
			where.append(" AND rv.reference = :reference");
			params.addValue("reference", filter.reference());
		}
		else {
			// No zone is more than a day from UTC, so the wide bounds use the index and the date test is exact.
			where.append(" AND rv.starts_at >= :lower AND rv.starts_at < :upper")
					.append(" AND CAST(rv.starts_at AT TIME ZONE rv.time_zone AS date) BETWEEN :from AND :to");
			params.addValue("lower", Timestamp.from(filter.from().minusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant()))
					.addValue("upper", Timestamp.from(filter.to().plusDays(2).atStartOfDay(ZoneOffset.UTC).toInstant()))
					.addValue("from", filter.from()).addValue("to", filter.to());
		}
		if (filter.status() != null) {
			where.append(" AND rv.status = :status");
			params.addValue("status", filter.status().name());
		}
		if (filter.restaurantId() != null) {
			where.append(" AND rv.restaurant_id = :r");
			params.addValue("r", filter.restaurantId());
		}
		return page(where.toString(), " ORDER BY rv.starts_at, rv.id", params, page, size);
	}

	/**
	 * Reservations starting in {@code [from, to)}, grouped by their local date in {@code zone} and by status (SPEC-005
	 * §3.1). Served by the index on {@code (restaurant_id, starts_at)}.
	 */
	public List<DayStatusCount> countByDay(UUID restaurantId, String zone, Instant from, Instant to) {
		return jdbc.query("""
				SELECT CAST(starts_at AT TIME ZONE :zone AS date) AS day, status, count(*) AS reservations,
				       sum(party_size) AS guests
				FROM reservations
				WHERE restaurant_id = :r AND starts_at >= :from AND starts_at < :to
				GROUP BY 1, 2
				""", new MapSqlParameterSource("r", restaurantId).addValue("zone", zone)
				.addValue("from", Timestamp.from(from)).addValue("to", Timestamp.from(to)),
				(rs, n) -> new DayStatusCount(rs.getObject("day", LocalDate.class),
						ReservationStatus.valueOf(rs.getString("status")), rs.getLong("reservations"),
						rs.getLong("guests")));
	}

	private Page page(String where, String order, MapSqlParameterSource params, int page, int size) {
		Long total = jdbc.queryForObject("SELECT count(*) FROM reservations rv" + where, params, Long.class);
		params.addValue("limit", size).addValue("offset", (long) page * size);
		List<ReservationRow> rows = jdbc.query(SELECT + where + order + " LIMIT :limit OFFSET :offset", params,
				ReservationRepository::map);
		return new Page(rows, total == null ? 0 : total);
	}

	private Optional<ReservationRow> one(String sql, MapSqlParameterSource params) {
		return jdbc.query(sql, params, ReservationRepository::map).stream().findFirst();
	}

	private static ReservationRow map(ResultSet rs, int n) throws SQLException {
		String cancelledBy = rs.getString("cancelled_by");
		Timestamp changed = rs.getTimestamp("status_changed_at");
		return new ReservationRow(rs.getObject("id", UUID.class), rs.getString("reference"),
				rs.getObject("restaurant_id", UUID.class), rs.getString("slug"), rs.getString("name"),
				rs.getObject("table_id", UUID.class), rs.getString("label"), rs.getObject("customer_user_id", UUID.class),
				rs.getInt("party_size"), rs.getTimestamp("starts_at").toInstant(), rs.getTimestamp("ends_at").toInstant(),
				rs.getString("time_zone"), ReservationStatus.valueOf(rs.getString("status")), rs.getString("guest_name"),
				rs.getString("guest_phone"), rs.getString("notes"), rs.getString("request_hash"),
				cancelledBy == null ? null : CancelledBy.valueOf(cancelledBy), rs.getString("cancellation_reason"),
				changed == null ? null : changed.toInstant(), rs.getInt("customer_cancel_cutoff_minutes"),
				rs.getTimestamp("created_at").toInstant(), ReservationSource.valueOf(rs.getString("source")));
	}
}
