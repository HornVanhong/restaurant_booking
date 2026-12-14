package com.restaurantbooking.api.identity.application;

import java.time.Clock;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.identity.domain.User;
import com.restaurantbooking.api.identity.infrastructure.UserRepository;

/** The signed-in user's own profile (FR-002). There is deliberately no way to address another user here. */
@Service
public class ProfileService {

	private final UserRepository users;
	private final Clock clock;
	private final ActiveAccount account;

	public ProfileService(UserRepository users, Clock clock, ActiveAccount account) {
		this.users = users;
		this.account = account;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public User get(UUID userId) {
		return find(userId);
	}

	/**
	 * Null arguments mean "unchanged". For phone, {@code null} means unchanged and {@code Optional.empty()} clears it.
	 */
	@Transactional
	public User update(UUID userId, String displayName, Optional<String> phone, String preferredLocale) {
		account.lock(userId);
		User user = find(userId);
		user.updateProfile(
				displayName != null ? displayName.strip() : user.getDisplayName(),
				phone != null ? phone.map(AuthenticationService::blankToNull).orElse(null) : user.getPhone(),
				preferredLocale != null ? preferredLocale : user.getPreferredLocale(),
				clock.instant());
		return user;
	}

	private User find(UUID userId) {
		// A valid token for a deleted user is treated as unauthenticated rather than leaking existence.
		return users.findById(userId)
				.orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED, "Authentication is required."));
	}
}
