package com.restaurantbooking.api.identity.application;

import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

/** Builds the HS256 signing key from {@code APP_JWT_SECRET}; refuses missing or short secrets at startup. */
public final class JwtKeys {

	public static final int MIN_SECRET_BYTES = 32;

	private JwtKeys() {
	}

	public static SecretKey hmacKey(String base64Secret) {
		if (base64Secret == null || base64Secret.isBlank()) {
			throw new IllegalStateException("APP_JWT_SECRET is not set (Base64, at least 32 bytes). Generate one with: openssl rand -base64 48");
		}
		byte[] bytes;
		try {
			bytes = Base64.getDecoder().decode(base64Secret.strip());
		}
		catch (IllegalArgumentException ex) {
			throw new IllegalStateException("APP_JWT_SECRET must be Base64 encoded");
		}
		if (bytes.length < MIN_SECRET_BYTES) {
			throw new IllegalStateException("APP_JWT_SECRET must decode to at least " + MIN_SECRET_BYTES + " bytes");
		}
		return new SecretKeySpec(bytes, "HmacSHA256");
	}
}
