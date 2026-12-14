package com.restaurantbooking.api.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class PasswordPolicyTest { // TC-009

	@ParameterizedTest
	@ValueSource(strings = { "abcdefghij", "correct horse battery", "ពាក្យសម្ងាត់ខ្ញុំ" })
	void accepts(String password) {
		assertThat(PasswordPolicy.violation(password)).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = { "", "abcdefghi", "          ", "\t\t\t\t\t\t\t\t\t\t\t" })
	void rejectsShortOrBlank(String password) {
		assertThat(PasswordPolicy.violation(password)).isPresent();
	}

	@org.junit.jupiter.api.Test
	void enforcesByteLimitNotCharacterLimit() {
		assertThat(PasswordPolicy.violation("a".repeat(72))).isEmpty();
		assertThat(PasswordPolicy.violation("a".repeat(73))).isPresent();
		assertThat(PasswordPolicy.violation("ក".repeat(24))).isEmpty(); // 72 bytes
		assertThat(PasswordPolicy.violation("ក".repeat(25))).isPresent(); // 75 bytes
		assertThat(PasswordPolicy.violation(null)).isPresent();
	}
}
