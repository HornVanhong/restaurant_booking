package com.restaurantbooking.api.identity.api;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import com.restaurantbooking.api.identity.application.AuthSession;
import com.restaurantbooking.api.identity.domain.Role;
import com.restaurantbooking.api.identity.domain.User;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Request and response bodies for SPEC-001 §3. */
public final class AuthDtos {

	static final String PHONE_REGEX = "^\\+?[0-9]{8,19}$";
	static final String PHONE_MESSAGE = "must be 8 to 20 digits, optionally starting with +";
	static final String NOT_ONLY_SPACES = ".*\\S.*";

	private AuthDtos() {
	}

	/** Public account types. There is deliberately no ADMIN value (FR-019). */
	public enum AccountType {
		CUSTOMER(Role.CUSTOMER), RESTAURANT_OWNER(Role.RESTAURANT_OWNER);

		private final Role role;

		AccountType(Role role) {
			this.role = role;
		}

		public Role role() {
			return role;
		}
	}

	public record RegisterRequest(
			@NotNull AccountType accountType,
			@NotNull @ValidEmail String email,
			@NotNull @ValidPassword String password,
			@NotBlank @Size(max = 100) String displayName,
			@Pattern(regexp = PHONE_REGEX, message = PHONE_MESSAGE) String phone) {
	}

	public record LoginRequest(@NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 1000) String password) {
	}

	/** Absent fields are left unchanged. For {@code phone}, JSON {@code null} clears it. */
	public record UpdateProfileRequest(
			@Size(min = 1, max = 100) @Pattern(regexp = NOT_ONLY_SPACES, message = "must not be blank") String displayName,
			Optional<@Pattern(regexp = PHONE_REGEX, message = PHONE_MESSAGE) String> phone,
			@Pattern(regexp = "en|km", message = "must be en or km") String preferredLocale) {
	}

	public record UserResponse(UUID id, String email, String displayName, String phone, Role role,
			String preferredLocale, Instant createdAt) {

		static UserResponse of(User user) {
			return new UserResponse(user.getId(), user.getEmail(), user.getDisplayName(), user.getPhone(),
					user.getRole(), user.getPreferredLocale(), user.getCreatedAt());
		}
	}

	public record AuthResponse(String accessToken, String tokenType, long expiresIn, UserResponse user) {

		static AuthResponse of(AuthSession session) {
			return new AuthResponse(session.accessToken().value(), "Bearer", session.accessToken().expiresInSeconds(),
					UserResponse.of(session.user()));
		}
	}
}
