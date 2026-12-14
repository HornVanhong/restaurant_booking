package com.restaurantbooking.api.identity.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import java.time.Clock;

import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.restaurantbooking.api.identity.infrastructure.UserRepository;

/** The API must not start with an unusable administrator setting (SPEC-001 §2.7). */
class AdminBootstrapTest {

	private final UserRepository users = mock(UserRepository.class);

	private void run(String email, String password) {
		AuthProperties properties = new AuthProperties(null, null, null, false, null,
				new AuthProperties.BootstrapAdmin(email, password));
		new AdminBootstrap(users, mock(PasswordEncoder.class), properties, Clock.systemUTC())
				.run(new DefaultApplicationArguments());
	}

	@Test
	void refusesAnInvalidEmailAndAWeakPassword() {
		assertThatThrownBy(() -> run("not-an-email", "long enough passphrase"))
				.hasMessageContaining("APP_BOOTSTRAP_ADMIN_EMAIL");
		assertThatThrownBy(() -> run("admin@example.com", "short"))
				.hasMessageContaining("APP_BOOTSTRAP_ADMIN_PASSWORD").hasMessageNotContaining("short");
		verifyNoInteractions(users);
	}

	@Test
	void doesNothingWhenOnlyOneSettingIsGiven() {
		run("admin@example.com", " ");
		run(null, "long enough passphrase");
		verifyNoInteractions(users);
	}
}
