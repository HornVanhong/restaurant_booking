package com.restaurantbooking.api.identity.application;

import com.restaurantbooking.api.identity.domain.User;

/** Result of a successful sign-in, registration, or refresh. */
public record AuthSession(User user, AccessTokenService.IssuedAccessToken accessToken,
		RefreshTokenService.IssuedRefreshToken refreshToken) {
}
