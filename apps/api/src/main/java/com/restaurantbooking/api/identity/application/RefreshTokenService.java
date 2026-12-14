package com.restaurantbooking.api.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.identity.domain.RefreshToken;
import com.restaurantbooking.api.identity.domain.User;
import com.restaurantbooking.api.identity.infrastructure.RefreshTokenRepository;
import com.restaurantbooking.api.identity.infrastructure.UserRepository;

/** Refresh-token sessions with single-use rotation and family revocation on reuse (FR-025, SPEC-001 §2.5). */
@Service
public class RefreshTokenService {

	private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);

	private final RefreshTokenRepository tokens;
	private final UserRepository users;
	private final AuthProperties properties;
	private final Clock clock;

	public RefreshTokenService(RefreshTokenRepository tokens, UserRepository users, AuthProperties properties, Clock clock) {
		this.tokens = tokens;
		this.users = users;
		this.properties = properties;
		this.clock = clock;
	}

	@Transactional
	public IssuedRefreshToken startSession(UUID userId) {
		Instant now = clock.instant();
		return save(userId, UUID.randomUUID(), now, now.plus(properties.refreshTokenTtl()));
	}

	/**
	 * Rotates a refresh token. Revocations must survive the error response, so {@link ApiException} does not roll the
	 * transaction back.
	 */
	@Transactional(noRollbackFor = ApiException.class)
	public Rotation rotate(String rawToken) {
		if (rawToken == null || rawToken.isBlank()) {
			throw invalid();
		}
		Instant now = clock.instant();
		String hash = TokenHasher.sha256Hex(rawToken);
		int updated = tokens.markUsed(hash, now);
		RefreshToken token = tokens.findByTokenHash(hash).orElseThrow(RefreshTokenService::invalid);
		if (updated == 0) {
			if (token.getUsedAt() != null) {
				tokens.revokeFamily(token.getFamilyId(), now);
				log.warn("Refresh token reuse detected; session revoked userId={} familyId={}", token.getUserId(), token.getFamilyId());
				throw new ApiException(ErrorCode.REFRESH_TOKEN_REUSED, "This session was revoked. Please sign in again.");
			}
			throw invalid();
		}
		Optional<User> user = users.findById(token.getUserId()).filter(User::isActive);
		if (user.isEmpty()) {
			tokens.revokeFamily(token.getFamilyId(), now);
			throw invalid();
		}
		IssuedRefreshToken next = save(token.getUserId(), token.getFamilyId(), now, token.getExpiresAt());
		return new Rotation(user.get(), next);
	}

	/** Revokes the session the token belongs to. Unknown tokens are ignored (logout is idempotent). */
	@Transactional
	public void revoke(String rawToken) {
		if (rawToken == null || rawToken.isBlank()) {
			return;
		}
		tokens.findByTokenHash(TokenHasher.sha256Hex(rawToken))
				.ifPresent(t -> tokens.revokeFamily(t.getFamilyId(), clock.instant()));
	}

	private IssuedRefreshToken save(UUID userId, UUID familyId, Instant now, Instant expiresAt) {
		String raw = TokenHasher.newToken();
		tokens.save(new RefreshToken(userId, familyId, TokenHasher.sha256Hex(raw), now, expiresAt));
		return new IssuedRefreshToken(raw, expiresAt);
	}

	private static ApiException invalid() {
		return new ApiException(ErrorCode.REFRESH_TOKEN_INVALID, "Your session has expired. Please sign in again.");
	}

	public record IssuedRefreshToken(String value, Instant expiresAt) {
	}

	public record Rotation(User user, IssuedRefreshToken refreshToken) {
	}
}
