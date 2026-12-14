package com.restaurantbooking.api.admin;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.admin.AdminUserViews.CreatedAdmin;
import com.restaurantbooking.api.admin.AdminUserViews.UserDetail;
import com.restaurantbooking.api.admin.AdminUserViews.UserRestaurant;
import com.restaurantbooking.api.admin.AdminUserViews.UserSummary;
import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.identity.application.PasswordResetService;
import com.restaurantbooking.api.identity.application.PasswordResetService.IssuedLink;
import com.restaurantbooking.api.identity.domain.AccountStatus;
import com.restaurantbooking.api.identity.domain.EmailAddress;
import com.restaurantbooking.api.identity.domain.Role;
import com.restaurantbooking.api.identity.domain.User;
import com.restaurantbooking.api.identity.infrastructure.RefreshTokenRepository;
import com.restaurantbooking.api.identity.infrastructure.UserRepository;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;

/** Account management by administrators (FR-015, FR-029; SPEC-006 §2.3, §2.4). */
@Service
class AdminUserService {

	private static final String TARGET = "USER";
	private static final String SUMMARY = "SELECT id, email, display_name, role, status, created_at FROM users";

	private final NamedParameterJdbcTemplate jdbc;
	private final UserRepository users;
	private final RefreshTokenRepository refreshTokens;
	private final ReservationRepository reservations;
	private final PasswordResetService passwordResets;
	private final AuditLog audit;
	private final Clock clock;

	AdminUserService(NamedParameterJdbcTemplate jdbc, UserRepository users, RefreshTokenRepository refreshTokens,
			ReservationRepository reservations, PasswordResetService passwordResets, AuditLog audit, Clock clock) {
		this.jdbc = jdbc;
		this.users = users;
		this.refreshTokens = refreshTokens;
		this.reservations = reservations;
		this.passwordResets = passwordResets;
		this.audit = audit;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public PageResponse<UserSummary> list(String q, Role role, AccountStatus status, int page, int size) {
		StringBuilder where = new StringBuilder(" WHERE true");
		MapSqlParameterSource params = new MapSqlParameterSource().addValue("limit", size)
				.addValue("offset", (long) page * size);
		if (q != null) {
			where.append(" AND (lower(email) LIKE :q ESCAPE '\\' OR lower(display_name) LIKE :q ESCAPE '\\')");
			params.addValue("q", "%" + q.toLowerCase(java.util.Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%")
					.replace("_", "\\_") + "%");
		}
		if (role != null) {
			where.append(" AND role = :role");
			params.addValue("role", role.name());
		}
		if (status != null) {
			where.append(" AND status = :status");
			params.addValue("status", status.name());
		}
		Long total = jdbc.queryForObject("SELECT count(*) FROM users" + where, params, Long.class);
		List<UserSummary> items = jdbc.query(
				SUMMARY + where + " ORDER BY created_at DESC, id LIMIT :limit OFFSET :offset", params,
				(rs, n) -> summary(rs));
		return PageResponse.of(items, page, size, total == null ? 0 : total);
	}

	@Transactional(readOnly = true)
	public UserDetail get(UUID id) {
		return detail(id);
	}

	@Transactional
	public CreatedAdmin createAdmin(Actor actor, String email, String displayName) {
		String normalized = EmailAddress.normalize(email);
		if (users.existsByEmail(normalized)) {
			throw emailTaken();
		}
		User user = new User(normalized, passwordResets.unknownPasswordHash(), displayName.strip(), null, Role.ADMIN,
				clock.instant());
		try {
			users.saveAndFlush(user);
		}
		catch (DataIntegrityViolationException ex) {
			throw emailTaken(); // concurrent creation with the same email
		}
		audit.record(actor, AuditAction.ADMIN_CREATED, TARGET, user.getId(), null, Map.of());
		IssuedLink link = passwordResets.issue(user.getId(), actor.userId());
		UserSummary created = new UserSummary(user.getId(), user.getEmail(), user.getDisplayName(), user.getRole(),
				user.getStatus(), user.getCreatedAt());
		return new CreatedAdmin(created, link.resetToken(), link.expiresAt());
	}

	@Transactional
	public UserDetail suspend(Actor actor, UUID id, String reason) {
		if (actor.userId().equals(id)) {
			throw transition("You cannot suspend your own account.");
		}
		User user = lock(actor, id);
		if (!user.isActive()) {
			throw transition("Only an active account can be suspended.");
		}
		user.suspend(clock.instant());
		users.flush();
		audit.record(actor, AuditAction.USER_SUSPENDED, TARGET, id, null, Map.of("reason", reason));
		refreshTokens.revokeAllForUser(id, clock.instant());
		return detail(id);
	}

	@Transactional
	public UserDetail reactivate(Actor actor, UUID id) {
		User user = lock(actor, id);
		if (user.getStatus() != AccountStatus.SUSPENDED) {
			throw transition("Only a suspended account can be reactivated.");
		}
		user.reactivate(clock.instant());
		users.flush();
		audit.record(actor, AuditAction.USER_REACTIVATED, TARGET, id, null, Map.of());
		return detail(id);
	}

	@Transactional
	public IssuedLink issuePasswordLink(Actor actor, UUID id) {
		User user = lock(actor, id);
		if (!user.isActive()) {
			throw transition("Reactivate the account before sending a password link.");
		}
		IssuedLink link = passwordResets.issue(id, actor.userId());
		audit.record(actor, AuditAction.PASSWORD_RESET_ISSUED, TARGET, id, null, Map.of());
		return link;
	}

	/**
	 * Removes the person from the account and from their reservations (FR-030, SPEC-008 §2.3). The account row is
	 * locked first, as booking does, so a booking made at the same moment cannot leave their details behind.
	 */
	@Transactional
	public void delete(Actor actor, UUID id) {
		if (actor.userId().equals(id)) {
			throw transition("You cannot delete your own account.");
		}
		User user = lock(actor, id);
		if (user.getStatus() == AccountStatus.DELETED) {
			throw transition("This account is already deleted.");
		}
		Instant now = clock.instant();
		if (user.getRole() == Role.RESTAURANT_OWNER) {
			requireNoRestaurantInUse(id, now);
			jdbc.update("DELETE FROM restaurant_memberships WHERE user_id = :id", new MapSqlParameterSource("id", id));
		}
		user.anonymise(passwordResets.unknownPasswordHash(), now);
		users.flush();
		MapSqlParameterSource params = new MapSqlParameterSource("id", id).addValue("actor", actor.userId())
				.addValue("now", Timestamp.from(now));
		jdbc.query("""
				UPDATE reservations SET status = 'CANCELLED', cancelled_by = 'ADMIN', status_changed_at = :now,
				       status_changed_by_user_id = :actor, updated_at = :now, version = version + 1
				WHERE customer_user_id = :id AND status = 'CONFIRMED' AND starts_at >= :now
				RETURNING id, restaurant_id
				""", params,
				(rs, n) -> new Cancelled(rs.getObject("id", UUID.class), rs.getObject("restaurant_id", UUID.class)))
				.forEach(c -> audit.record(actor, AuditAction.RESERVATION_CANCELLED, "RESERVATION", c.id(),
						c.restaurantId(), Map.of()));
		jdbc.update("""
				UPDATE reservations SET guest_name = 'Deleted guest', guest_phone = NULL, notes = NULL,
				       cancellation_reason = NULL, idempotency_key = NULL, request_hash = NULL, updated_at = :now,
				       version = version + 1
				WHERE customer_user_id = :id
				""", params);
		jdbc.update("DELETE FROM refresh_tokens WHERE user_id = :id", params);
		jdbc.update("DELETE FROM password_reset_tokens WHERE user_id = :id", params);
		audit.record(actor, AuditAction.USER_DELETED, TARGET, id, null, Map.of());
	}

	private record Cancelled(UUID id, UUID restaurantId) {
	}

	/** A published restaurant, or one with people booked, must not lose its owner. */
	private void requireNoRestaurantInUse(UUID ownerId, Instant now) {
		MapSqlParameterSource params = new MapSqlParameterSource("id", ownerId).addValue("now", Timestamp.from(now));
		// Locked so that an approval at the same moment waits.
		jdbc.queryForList("""
				SELECT r.id FROM restaurants r JOIN restaurant_memberships m ON m.restaurant_id = r.id
				WHERE m.user_id = :id ORDER BY r.id FOR UPDATE OF r
				""", params);
		List<String> inUse = jdbc.queryForList("""
				SELECT r.name FROM restaurants r JOIN restaurant_memberships m ON m.restaurant_id = r.id
				WHERE m.user_id = :id AND (r.status = 'APPROVED' OR EXISTS (SELECT 1 FROM reservations v
				      WHERE v.restaurant_id = r.id AND v.status = 'CONFIRMED' AND v.starts_at >= :now))
				ORDER BY lower(r.name)
				""", params, String.class);
		if (!inUse.isEmpty()) {
			throw transition("Suspend these restaurants and cancel their upcoming reservations first: "
					+ String.join(", ", inUse));
		}
	}

	/**
	 * Locks the account. For an administrator account every administrator row is locked, in one order, and the acting
	 * one is checked again: two administrators suspending each other cannot both succeed.
	 */
	private User lock(Actor actor, UUID id) {
		List<String> role = jdbc.queryForList("SELECT role FROM users WHERE id = :id", new MapSqlParameterSource("id", id),
				String.class);
		if (role.isEmpty()) {
			throw ApiException.notFound();
		}
		if (Role.ADMIN.name().equals(role.get(0))) {
			List<UUID> active = jdbc
					.query("SELECT id, status FROM users WHERE role = 'ADMIN' ORDER BY id FOR UPDATE",
							(rs, n) -> "ACTIVE".equals(rs.getString("status")) ? rs.getObject("id", UUID.class) : null)
					.stream().filter(java.util.Objects::nonNull).toList();
			if (!active.contains(actor.userId())) {
				throw new ApiException(ErrorCode.ACCOUNT_SUSPENDED, "This account is suspended. Contact support.");
			}
		}
		else {
			jdbc.queryForList("SELECT id FROM users WHERE id = :id FOR UPDATE", new MapSqlParameterSource("id", id));
		}
		return users.findById(id).orElseThrow(ApiException::notFound);
	}

	private UserDetail detail(UUID id) {
		record Row(UserSummary user, String phone, String locale) {
		}
		Row row = jdbc.query("SELECT id, email, display_name, role, status, created_at, phone, preferred_locale "
				+ "FROM users WHERE id = :id", new MapSqlParameterSource("id", id),
				(rs, n) -> new Row(summary(rs), rs.getString("phone"), rs.getString("preferred_locale")))
				.stream().findFirst().orElseThrow(ApiException::notFound);
		UserSummary u = row.user();
		List<UserRestaurant> restaurants = jdbc.query("""
				SELECT r.id, r.name, r.status FROM restaurant_memberships m
				JOIN restaurants r ON r.id = m.restaurant_id
				WHERE m.user_id = :id ORDER BY lower(r.name), r.id
				""", new MapSqlParameterSource("id", id), (rs, n) -> new UserRestaurant(rs.getObject("id", UUID.class),
				rs.getString("name"), RestaurantStatus.valueOf(rs.getString("status"))));
		int upcoming = u.role() == Role.CUSTOMER ? reservations.countUpcoming(id, clock.instant()) : 0;
		return new UserDetail(u.id(), u.email(), u.displayName(), u.role(), u.status(), u.createdAt(), row.phone(),
				row.locale(), restaurants, upcoming);
	}

	private static UserSummary summary(ResultSet rs) throws SQLException {
		Timestamp created = rs.getTimestamp("created_at");
		return new UserSummary(rs.getObject("id", UUID.class), rs.getString("email"), rs.getString("display_name"),
				Role.valueOf(rs.getString("role")), AccountStatus.valueOf(rs.getString("status")), created.toInstant());
	}

	private static ApiException transition(String detail) {
		return new ApiException(ErrorCode.INVALID_STATUS_TRANSITION, detail);
	}

	private static ApiException emailTaken() {
		return new ApiException(ErrorCode.EMAIL_ALREADY_REGISTERED, "An account with this email already exists.");
	}
}
