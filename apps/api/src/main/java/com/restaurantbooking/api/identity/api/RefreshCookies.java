package com.restaurantbooking.api.identity.api;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import com.restaurantbooking.api.identity.application.AuthProperties;

/** The refresh-token cookie (SPEC-001 §2.5): HttpOnly, Secure, SameSite=Strict, scoped to the auth endpoints. */
@Component
public class RefreshCookies {

	public static final String NAME = "rb_refresh";
	public static final String PATH = "/api/v1/auth";

	private final boolean secure;
	private final Clock clock;

	public RefreshCookies(AuthProperties properties, Clock clock) {
		this.secure = properties.cookieSecure();
		this.clock = clock;
	}

	public ResponseCookie issue(String value, Instant expiresAt) {
		Duration maxAge = Duration.between(clock.instant(), expiresAt);
		return base(value).maxAge(maxAge.isNegative() ? Duration.ZERO : maxAge).build();
	}

	public ResponseCookie clear() {
		return base("").maxAge(Duration.ZERO).build();
	}

	private ResponseCookie.ResponseCookieBuilder base(String value) {
		return ResponseCookie.from(NAME, value).httpOnly(true).secure(secure).sameSite("Strict").path(PATH);
	}
}
