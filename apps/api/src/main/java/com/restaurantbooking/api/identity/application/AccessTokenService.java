package com.restaurantbooking.api.identity.application;

import java.time.Clock;
import java.time.Instant;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import com.restaurantbooking.api.identity.domain.User;

/** Issues short-lived HS256 access tokens (SPEC-001 §2.4). */
@Service
public class AccessTokenService {

	public static final String ROLE_CLAIM = "role";

	private final JwtEncoder encoder;
	private final AuthProperties.Jwt jwt;
	private final Clock clock;

	public AccessTokenService(JwtEncoder encoder, AuthProperties properties, Clock clock) {
		this.encoder = encoder;
		this.jwt = properties.jwt();
		this.clock = clock;
	}

	public IssuedAccessToken issue(User user) {
		Instant now = clock.instant();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer(jwt.issuer())
				.subject(user.getId().toString())
				.issuedAt(now)
				.expiresAt(now.plus(jwt.accessTokenTtl()))
				.claim(ROLE_CLAIM, user.getRole().name())
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
		return new IssuedAccessToken(token, jwt.accessTokenTtl().toSeconds());
	}

	public record IssuedAccessToken(String value, long expiresInSeconds) {
	}
}
