package com.restaurantbooking.api.identity.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.identity.api.AuthDtos.AuthResponse;
import com.restaurantbooking.api.identity.api.AuthDtos.LoginRequest;
import com.restaurantbooking.api.identity.api.AuthDtos.PasswordResetRequest;
import com.restaurantbooking.api.identity.api.AuthDtos.RegisterRequest;
import com.restaurantbooking.api.identity.application.AuthSession;
import com.restaurantbooking.api.identity.application.AuthenticationService;
import com.restaurantbooking.api.identity.application.PasswordResetService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

	/** Required on cookie-authenticated endpoints; a cross-site form cannot send it (SPEC-001 §2.5). */
	public static final String CSRF_HEADER = "X-CSRF-Guard";

	private final AuthenticationService auth;
	private final RefreshCookies cookies;
	private final PasswordResetService passwordResets;

	public AuthController(AuthenticationService auth, RefreshCookies cookies, PasswordResetService passwordResets) {
		this.auth = auth;
		this.passwordResets = passwordResets;
		this.cookies = cookies;
	}

	@ApiDoc(value = "Register a customer or restaurant owner", success = 201, errors = { 409, 429 })
	@PostMapping("/register")
	ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest body, HttpServletRequest request) {
		AuthSession session = auth.register(body.accountType().role(), body.email(), body.password(), body.displayName(),
				body.phone(), request.getRemoteAddr());
		return respond(HttpStatus.CREATED, session);
	}

	@ApiDoc(value = "Sign in with email and password", errors = { 401, 403, 429 })
	@PostMapping("/login")
	ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest body, HttpServletRequest request) {
		return respond(HttpStatus.OK, auth.login(body.email(), body.password(), request.getRemoteAddr()));
	}

	/** Public: the one-time token is the credential (FR-029). No cookie is read or set. */
	@ApiDoc(value = "Set a password with a one-time link", success = 204, errors = 429)
	@PostMapping("/password-reset")
	ResponseEntity<Void> resetPassword(@Valid @RequestBody PasswordResetRequest body, HttpServletRequest request) {
		passwordResets.reset(body.token(), body.password(), request.getRemoteAddr());
		return ResponseEntity.noContent().build();
	}

	@ApiDoc(value = "Exchange the refresh cookie for a new access token", errors = { 401, 403 })
	@PostMapping("/refresh")
	ResponseEntity<AuthResponse> refresh(@CookieValue(name = RefreshCookies.NAME, required = false) String token,
			@RequestHeader(name = CSRF_HEADER, required = false) String guard) {
		requireCsrfHeader(guard);
		return respond(HttpStatus.OK, auth.refresh(token));
	}

	@ApiDoc(value = "End the session of the refresh cookie", success = 204, errors = 403)
	@PostMapping("/logout")
	ResponseEntity<Void> logout(@CookieValue(name = RefreshCookies.NAME, required = false) String token,
			@RequestHeader(name = CSRF_HEADER, required = false) String guard) {
		requireCsrfHeader(guard);
		auth.logout(token);
		return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookies.clear().toString()).build();
	}

	private ResponseEntity<AuthResponse> respond(HttpStatus status, AuthSession session) {
		return ResponseEntity.status(status)
				.header(HttpHeaders.SET_COOKIE, cookies.issue(session.refreshToken().value(), session.refreshToken().expiresAt()).toString())
				.header(HttpHeaders.CACHE_CONTROL, "no-store")
				.body(AuthResponse.of(session));
	}

	private static void requireCsrfHeader(String guard) {
		if (!"1".equals(guard)) {
			throw new ApiException(ErrorCode.CSRF_HEADER_MISSING, "The " + CSRF_HEADER + " header is required.");
		}
	}
}
