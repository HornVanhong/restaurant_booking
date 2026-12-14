package com.restaurantbooking.api.identity.application;

import java.time.Clock;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.identity.domain.EmailAddress;
import com.restaurantbooking.api.identity.domain.PasswordPolicy;
import com.restaurantbooking.api.identity.domain.Role;
import com.restaurantbooking.api.identity.domain.User;
import com.restaurantbooking.api.identity.infrastructure.UserRepository;

/**
 * Creates the first administrator from APP_BOOTSTRAP_ADMIN_EMAIL / _PASSWORD (D-007, SPEC-001 §2.7). Does nothing
 * when unset or when the account already exists; never overwrites a password.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

	private final UserRepository users;
	private final PasswordEncoder passwordEncoder;
	private final AuthProperties.BootstrapAdmin config;
	private final Clock clock;

	public AdminBootstrap(UserRepository users, PasswordEncoder passwordEncoder, AuthProperties properties, Clock clock) {
		this.users = users;
		this.passwordEncoder = passwordEncoder;
		this.config = properties.bootstrapAdmin();
		this.clock = clock;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		if (isBlank(config.email()) || isBlank(config.password())) {
			return;
		}
		if (!EmailAddress.isValid(config.email())) {
			throw new IllegalStateException("APP_BOOTSTRAP_ADMIN_EMAIL is not a valid email address");
		}
		PasswordPolicy.violation(config.password()).ifPresent(msg -> {
			throw new IllegalStateException("APP_BOOTSTRAP_ADMIN_PASSWORD " + msg);
		});
		String email = EmailAddress.normalize(config.email());
		if (users.existsByEmail(email)) {
			return;
		}
		User admin = users.save(
				new User(email, passwordEncoder.encode(config.password()), "Administrator", null, Role.ADMIN, clock.instant()));
		log.info("Bootstrap administrator created userId={}", admin.getId());
	}

	private static boolean isBlank(String value) {
		return value == null || value.isBlank();
	}
}
