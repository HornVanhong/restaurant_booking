package com.restaurantbooking.api.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class EmailAddressTest { // TC-010

	@Test
	void normalizesCaseAndSurroundingWhitespace() {
		assertThat(EmailAddress.normalize("  Dara.Sok@Example.COM ")).isEqualTo("dara.sok@example.com");
	}

	@ParameterizedTest
	@ValueSource(strings = { "a@b.co", "dara.sok+test@mail.example.com", " UPPER@EXAMPLE.ORG " })
	void acceptsValid(String email) {
		assertThat(EmailAddress.isValid(email)).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = { "", "plain", "a@b", "a@@b.com", "a b@c.com", "a@b..com", "a@.com", "a@b.com." })
	void rejectsInvalid(String email) {
		assertThat(EmailAddress.isValid(email)).isFalse();
	}

	@Test
	void rejectsOverlongAndNull() {
		assertThat(EmailAddress.isValid("a".repeat(250) + "@b.co")).isFalse();
		assertThat(EmailAddress.isValid(null)).isFalse();
	}
}
