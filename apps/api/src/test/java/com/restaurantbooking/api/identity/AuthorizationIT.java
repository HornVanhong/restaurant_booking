package com.restaurantbooking.api.identity;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.identity.application.JwtKeys;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class AuthorizationIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Value("${app.auth.jwt.secret}")
	private String secret;

	@Value("${app.auth.bootstrap-admin.email}")
	private String adminEmail;

	@Value("${app.auth.bootstrap-admin.password}")
	private String adminPassword;

	private TestApi api;

	@BeforeEach
	void setUp() {
		api = new TestApi(client, jdbc);
	}

	@Test // TC-024: no admin route exists yet, so passing authorization shows up as 404 instead of 403
	void onlyAdminsPassAdminRoutes() {
		TestApi.Session customer = api.register("CUSTOMER");
		TestApi.Session owner = api.register("RESTAURANT_OWNER");
		TestApi.Session admin = api.login(adminEmail, adminPassword);

		get("/api/v1/admin/users", customer.bearer()).expectStatus().isForbidden()
				.expectBody().jsonPath("$.code").isEqualTo("FORBIDDEN");
		get("/api/v1/admin/users", owner.bearer()).expectStatus().isForbidden();
		get("/api/v1/admin/users", admin.bearer()).expectStatus().isNotFound();
		get("/api/v1/admin/users", null).expectStatus().isUnauthorized();
	}

	@Test // TC-025
	void onlyOwnersPassOwnerRoutes() {
		TestApi.Session customer = api.register("CUSTOMER");
		TestApi.Session owner = api.register("RESTAURANT_OWNER");

		get("/api/v1/owner/restaurants", customer.bearer()).expectStatus().isForbidden();
		// The owner passes the role gate; since SPEC-002 the route exists and lists the owner's restaurants.
		get("/api/v1/owner/restaurants", owner.bearer()).expectStatus().isOk();
	}

	@Test // TC-026
	void forgedWrongIssuerAndExpiredTokensAreRejected() {
		TestApi.Session customer = api.register("CUSTOMER");
		String token = customer.accessToken();
		String tampered = token.substring(0, token.length() - 4) + (token.endsWith("AAAA") ? "BBBB" : "AAAA");
		UUID subject = customer.userId();
		Instant now = Instant.now();

		String wrongIssuer = sign(subject, "someone-else", now, now.plus(15, ChronoUnit.MINUTES));
		String expired = sign(subject, "restaurant-booking-api", now.minus(30, ChronoUnit.MINUTES), now.minus(10, ChronoUnit.MINUTES));
		String otherKey = signWith("b3RoZXIta2V5LW90aGVyLWtleS1vdGhlci1rZXktb3RoZXIta2V5LTEyMzQ1Njc4OTA=", subject, now);

		for (String bad : new String[] { tampered, wrongIssuer, expired, otherKey }) {
			get("/api/v1/me", "Bearer " + bad).expectStatus().isUnauthorized()
					.expectBody().jsonPath("$.code").isEqualTo("UNAUTHENTICATED");
		}
		get("/api/v1/me", customer.bearer()).expectStatus().isOk();
	}

	private RestTestClient.ResponseSpec get(String path, String authorization) {
		RestTestClient.RequestHeadersSpec<?> spec = client.get().uri(path);
		if (authorization != null) {
			spec = spec.header("Authorization", authorization);
		}
		return spec.exchange();
	}

	private String sign(UUID subject, String issuer, Instant issuedAt, Instant expiresAt) {
		return encode(secret, subject, issuer, issuedAt, expiresAt);
	}

	private static String signWith(String key, UUID subject, Instant now) {
		return encode(key, subject, "restaurant-booking-api", now, now.plus(15, ChronoUnit.MINUTES));
	}

	private static String encode(String base64Key, UUID subject, String issuer, Instant issuedAt, Instant expiresAt) {
		NimbusJwtEncoder encoder = NimbusJwtEncoder.withSecretKey(JwtKeys.hmacKey(base64Key)).algorithm(MacAlgorithm.HS256).build();
		JwtClaimsSet claims = JwtClaimsSet.builder().issuer(issuer).subject(subject.toString())
				.issuedAt(issuedAt).expiresAt(expiresAt).claim("role", "ADMIN").build();
		return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
	}
}
