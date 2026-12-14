package com.restaurantbooking.api.identity.domain;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Password rules (SPEC-001 §2.2): 10 to 72 characters, at most 72 UTF-8 bytes (BCrypt's input limit), and not only
 * whitespace. No composition rules, following NIST SP 800-63B.
 */
public final class PasswordPolicy {

	public static final int MIN_LENGTH = 10;
	public static final int MAX_BYTES = 72;
	public static final String MESSAGE = "must be 10 to 72 characters (at most 72 bytes) and not only spaces";

	private PasswordPolicy() {
	}

	/** Returns the violation message, or empty when the password is acceptable. */
	public static Optional<String> violation(String password) {
		if (password == null
				|| password.codePointCount(0, password.length()) < MIN_LENGTH
				|| password.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES
				|| password.isBlank()) {
			return Optional.of(MESSAGE);
		}
		return Optional.empty();
	}
}
