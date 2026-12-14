package com.restaurantbooking.api.identity.application;

import java.time.Clock;

import org.springframework.stereotype.Component;

import com.restaurantbooking.api.common.error.ApiException;

/** Login and registration limits (D-004). */
@Component
public class AuthRateLimits {

	private final FixedWindowRateLimiter login;
	private final FixedWindowRateLimiter accountLogin;
	private final FixedWindowRateLimiter registration;
	private final FixedWindowRateLimiter passwordReset;

	public AuthRateLimits(AuthProperties properties, Clock clock) {
		AuthProperties.RateLimit cfg = properties.rateLimit();
		this.login = new FixedWindowRateLimiter(cfg.loginAttempts(), cfg.window(), clock);
		this.accountLogin = new FixedWindowRateLimiter(cfg.accountLoginAttempts(), cfg.accountWindow(), clock);
		this.registration = new FixedWindowRateLimiter(cfg.registrations(), cfg.window(), clock);
		this.passwordReset = new FixedWindowRateLimiter(cfg.passwordResets(), cfg.window(), clock);
	}

	public void checkLogin(String clientIp, String normalizedEmail) {
		login.tryAcquire(clientIp + "|" + normalizedEmail).ifPresent(s -> {
			throw ApiException.rateLimited(s);
		});
		// Independent of the IP, so rotating a spoofed X-Forwarded-For cannot bypass it.
		accountLogin.tryAcquire(normalizedEmail).ifPresent(s -> {
			throw ApiException.rateLimited(s);
		});
	}

	public void checkPasswordReset(String clientIp) {
		passwordReset.tryAcquire(clientIp).ifPresent(s -> {
			throw ApiException.rateLimited(s);
		});
	}

	public void checkRegistration(String clientIp) {
		registration.tryAcquire(clientIp).ifPresent(s -> {
			throw ApiException.rateLimited(s);
		});
	}
}
