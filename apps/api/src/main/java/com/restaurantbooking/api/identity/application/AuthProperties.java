package com.restaurantbooking.api.identity.application;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Authentication settings (SPEC-001 §2.4–§2.8). Bound from {@code app.auth.*}. */
@ConfigurationProperties("app.auth")
public record AuthProperties(
		Jwt jwt,
		@DefaultValue("14d") Duration refreshTokenTtl,
		@DefaultValue("10s") Duration refreshReuseGrace,
		@DefaultValue("true") boolean cookieSecure,
		@DefaultValue RateLimit rateLimit,
		@DefaultValue BootstrapAdmin bootstrapAdmin) {

	public record Jwt(String secret, @DefaultValue("restaurant-booking-api") String issuer,
			@DefaultValue("15m") Duration accessTokenTtl) {
	}

	/**
	 * {@code loginAttempts} per (IP, email), {@code registrations} and {@code passwordResets} per IP use {@code window}.
	 * {@code accountLoginAttempts} per email uses {@code accountWindow} and does not depend on the client IP, which a
	 * client can spoof through the web proxy until an edge proxy sets X-Forwarded-For (BUG-001).
	 */
	public record RateLimit(@DefaultValue("5") int loginAttempts, @DefaultValue("10") int registrations,
			@DefaultValue("60s") Duration window, @DefaultValue("20") int accountLoginAttempts,
			@DefaultValue("15m") Duration accountWindow, @DefaultValue("10") int passwordResets) {
	}

	public record BootstrapAdmin(String email, String password) {
	}
}
