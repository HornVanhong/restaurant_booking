package com.restaurantbooking.api.identity.application;

import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;

/**
 * An access token outlives a suspension or deletion, so writes that store personal data lock the account row and
 * check it in the same transaction (SPEC-008 §2.3). A deletion running at the same time waits, or is waited for.
 */
@Component
public class ActiveAccount {

	private final JdbcTemplate jdbc;

	ActiveAccount(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	@Transactional(propagation = Propagation.MANDATORY)
	public void lock(UUID userId) {
		List<String> status = jdbc.queryForList("SELECT status FROM users WHERE id = ? FOR UPDATE", String.class, userId);
		if (status.isEmpty() || "DELETED".equals(status.get(0))) {
			throw new ApiException(ErrorCode.UNAUTHENTICATED, "Authentication is required.");
		}
		if (!"ACTIVE".equals(status.get(0))) {
			throw new ApiException(ErrorCode.ACCOUNT_SUSPENDED, "This account is suspended. Contact support.");
		}
	}
}
