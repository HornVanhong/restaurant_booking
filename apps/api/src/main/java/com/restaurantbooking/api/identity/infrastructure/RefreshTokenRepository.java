package com.restaurantbooking.api.identity.infrastructure;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.restaurantbooking.api.identity.domain.RefreshToken;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

	Optional<RefreshToken> findByTokenHash(String tokenHash);

	/**
	 * Marks a usable token as used. Returns 1 for exactly one caller even under concurrency: PostgreSQL re-checks
	 * {@code used_at IS NULL} after acquiring the row lock, so a concurrent second update affects 0 rows.
	 */
	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("""
			update RefreshToken t set t.usedAt = :now
			where t.tokenHash = :hash and t.usedAt is null and t.revokedAt is null and t.expiresAt > :now""")
	int markUsed(@Param("hash") String tokenHash, @Param("now") Instant now);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select t from RefreshToken t where t.tokenHash = :hash")
	Optional<RefreshToken> lockByTokenHash(@Param("hash") String tokenHash);

	/** Marks the family's usable tokens as both used and revoked, so presenting one later counts as reuse. */
	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("""
			update RefreshToken t set t.usedAt = :now, t.revokedAt = :now
			where t.familyId = :familyId and t.usedAt is null and t.revokedAt is null""")
	int retireUnused(@Param("familyId") UUID familyId, @Param("now") Instant now);

	/** Whether another token of the family was exchanged at or after {@code since} (retired tokens do not count). */
	@Query("""
			select count(t) > 0 from RefreshToken t
			where t.familyId = :familyId and t.id <> :id and t.usedAt >= :since and t.revokedAt is null""")
	boolean anyUsedSince(@Param("familyId") UUID familyId, @Param("id") UUID id, @Param("since") Instant since);

	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("update RefreshToken t set t.revokedAt = :now where t.familyId = :familyId and t.revokedAt is null")
	int revokeFamily(@Param("familyId") UUID familyId, @Param("now") Instant now);

	/** Ends every session of an account (suspension, password reset). */
	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("update RefreshToken t set t.revokedAt = :now where t.userId = :userId and t.revokedAt is null")
	int revokeAllForUser(@Param("userId") UUID userId, @Param("now") Instant now);
}
