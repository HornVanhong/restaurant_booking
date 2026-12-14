package com.restaurantbooking.api.identity.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.restaurantbooking.api.identity.domain.Role;
import com.restaurantbooking.api.identity.domain.User;

class AccessTokenServiceTest { // TC-027

	private static final String SECRET = "dW5pdC10ZXN0LXNlY3JldC11bml0LXRlc3Qtc2VjcmV0LTEyMzQ1Njc4OTA=";

	@Test
	void issuesHs256TokenWithSubjectRoleIssuerAndFifteenMinuteExpiry() {
		Instant now = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
		AuthProperties props = new AuthProperties(new AuthProperties.Jwt(SECRET, "test-issuer", Duration.ofMinutes(15)),
				Duration.ofDays(14), Duration.ofSeconds(10), true, new AuthProperties.RateLimit(5, 10, Duration.ofSeconds(60), 20, Duration.ofMinutes(15), 10),
				new AuthProperties.BootstrapAdmin(null, null));
		var encoder = NimbusJwtEncoder.withSecretKey(JwtKeys.hmacKey(SECRET)).algorithm(MacAlgorithm.HS256).build();
		var service = new AccessTokenService(encoder, props, Clock.fixed(now, ZoneOffset.UTC));
		User user = new User("a@b.co", "hash", "A", null, Role.RESTAURANT_OWNER, now);

		AccessTokenService.IssuedAccessToken issued = service.issue(user);

		Jwt jwt = NimbusJwtDecoder.withSecretKey(JwtKeys.hmacKey(SECRET)).macAlgorithm(MacAlgorithm.HS256).build()
				.decode(issued.value());
		assertThat(issued.expiresInSeconds()).isEqualTo(900);
		assertThat(jwt.getHeaders()).containsEntry("alg", "HS256");
		assertThat(jwt.getSubject()).isEqualTo(user.getId().toString());
		assertThat(jwt.getClaimAsString("role")).isEqualTo("RESTAURANT_OWNER");
		assertThat(jwt.getClaimAsString("iss")).isEqualTo("test-issuer");
		assertThat(jwt.getIssuedAt()).isEqualTo(now);
		assertThat(jwt.getExpiresAt()).isEqualTo(now.plus(Duration.ofMinutes(15)));
	}

	@Test
	void rejectsMissingShortOrNonBase64Secret() {
		assertThatThrownBy(() -> JwtKeys.hmacKey(null)).hasMessageContaining("APP_JWT_SECRET is not set");
		assertThatThrownBy(() -> JwtKeys.hmacKey("c2hvcnQ=")).hasMessageContaining("at least 32 bytes");
		assertThatThrownBy(() -> JwtKeys.hmacKey("not base64 !!")).hasMessageContaining("Base64");
	}
}
