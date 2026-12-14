package com.restaurantbooking.api.identity.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.util.UUID;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.identity.api.AuthDtos.UpdateProfileRequest;
import com.restaurantbooking.api.identity.api.AuthDtos.UserResponse;
import com.restaurantbooking.api.identity.application.ProfileService;

import jakarta.validation.Valid;

/** The signed-in user's profile (FR-002). Identity comes only from the token subject. */
@RestController
@RequestMapping("/api/v1/me")
public class ProfileController {

	private final ProfileService profiles;

	public ProfileController(ProfileService profiles) {
		this.profiles = profiles;
	}

	@ApiDoc("Read the signed-in account")
	@GetMapping
	UserResponse get(@AuthenticationPrincipal Jwt jwt) {
		return UserResponse.of(profiles.get(userId(jwt)));
	}

	@ApiDoc("Change the signed-in account's profile")
	@PatchMapping
	UserResponse update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateProfileRequest body) {
		return UserResponse.of(profiles.update(userId(jwt), body.displayName(), body.phone(), body.preferredLocale()));
	}

	private static UUID userId(Jwt jwt) {
		return UUID.fromString(jwt.getSubject());
	}
}
