package com.restaurantbooking.api.identity.application;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.identity.domain.User;
import com.restaurantbooking.api.identity.infrastructure.RefreshTokenRepository;
import com.restaurantbooking.api.identity.infrastructure.UserRepository;

/**
 * One-time password links issued by an administrator (FR-029, SPEC-006 §2.4). Only the SHA-256 hash of a token is
 * stored; the token itself is returned once, to the administrator who issued it.
 */
@Service
public class PasswordResetService {

	private static final Duration LIFETIME = Duration.ofHours(24);

	private final NamedParameterJdbcTemplate jdbc;
	private final UserRepository users;
	private final RefreshTokenRepository refreshTokens;
	private final PasswordEncoder passwordEncoder;
	private final AuthRateLimits rateLimits;
	private final AuditLog audit;
	private final Clock clock;

	PasswordResetService(NamedParameterJdbcTemplate jdbc, UserRepository users, RefreshTokenRepository refreshTokens,
			PasswordEncoder passwordEncoder, AuthRateLimits rateLimits, AuditLog audit, Clock clock) {
		this.jdbc = jdbc;
		this.users = users;
		this.refreshTokens = refreshTokens;
		this.passwordEncoder = passwordEncoder;
		this.rateLimits = rateLimits;
		this.audit = audit;
		this.clock = clock;
	}

	public record IssuedLink(String resetToken, Instant expiresAt) {
	}

	/** Replaces the account's earlier unused links. The caller checks who may issue and that the account is active. */
	@Transactional(propagation = Propagation.MANDATORY)
	public IssuedLink issue(UUID userId, UUID issuedBy) {
		// Serialises two issues for one account, so only the newest link stays usable.
		jdbc.queryForList("SELECT id FROM users WHERE id = :id FOR UPDATE", new MapSqlParameterSource("id", userId));
		Instant now = clock.instant();
		jdbc.update("UPDATE password_reset_tokens SET revoked_at = :now "
				+ "WHERE user_id = :user AND used_at IS NULL AND revoked_at IS NULL",
				new MapSqlParameterSource("user", userId).addValue("now", Timestamp.from(now)));
		String token = TokenHasher.newToken();
		Instant expiresAt = now.plus(LIFETIME);
		jdbc.update("""
				INSERT INTO password_reset_tokens (id, user_id, token_hash, created_at, expires_at, created_by_user_id)
				VALUES (:id, :user, :hash, :now, :expires, :by)
				""", new MapSqlParameterSource("id", UUID.randomUUID()).addValue("user", userId)
				.addValue("hash", TokenHasher.sha256Hex(token)).addValue("now", Timestamp.from(now))
				.addValue("expires", Timestamp.from(expiresAt)).addValue("by", issuedBy));
		return new IssuedLink(token, expiresAt);
	}

	/** An unusable password hash for a new account: nobody knows the password it was made from. */
	public String unknownPasswordHash() {
		return passwordEncoder.encode(TokenHasher.newToken());
	}

	/** The password has already passed the policy. Unknown, used, expired and replaced links answer alike. */
	@Transactional
	public void reset(String token, String password, String clientIp) {
		rateLimits.checkPasswordReset(clientIp);
		Instant now = clock.instant();
		// The row lock lets one of two simultaneous uses through; the other sees used_at set.
		List<UUID> owner = jdbc.query("""
				UPDATE password_reset_tokens SET used_at = :now
				WHERE token_hash = :hash AND used_at IS NULL AND revoked_at IS NULL AND expires_at > :now
				RETURNING user_id
				""", new MapSqlParameterSource("hash", TokenHasher.sha256Hex(token)).addValue("now", Timestamp.from(now)),
				(rs, n) -> rs.getObject("user_id", UUID.class));
		User user = owner.isEmpty() ? null : users.findById(owner.get(0)).filter(User::isActive).orElse(null);
		if (user == null) {
			throw new ApiException(ErrorCode.RESET_LINK_INVALID,
					"This link cannot be used. Ask an administrator for a new one.");
		}
		user.changePassword(passwordEncoder.encode(password), now);
		audit.record(new Actor(user.getId(), user.getRole().name()), AuditAction.PASSWORD_RESET_COMPLETED, "USER",
				user.getId(), null, Map.of());
		refreshTokens.revokeAllForUser(user.getId(), now);
	}
}
