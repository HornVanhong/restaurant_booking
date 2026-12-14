package com.restaurantbooking.api.common.web;

import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;

import com.restaurantbooking.api.identity.application.AccessTokenService;

/** The authenticated caller, taken only from the verified access token (never from the request body). */
public record Actor(UUID userId, String role) {

	public static Actor of(Jwt jwt) {
		return new Actor(UUID.fromString(jwt.getSubject()), jwt.getClaimAsString(AccessTokenService.ROLE_CLAIM));
	}
}
