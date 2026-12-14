package com.restaurantbooking.api.identity.application;

import java.time.Clock;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.identity.domain.EmailAddress;
import com.restaurantbooking.api.identity.domain.Role;
import com.restaurantbooking.api.identity.domain.User;
import com.restaurantbooking.api.identity.infrastructure.UserRepository;

/** Registration, sign-in, refresh, and sign-out (FR-001, FR-019, FR-025). */
@Service
public class AuthenticationService {

	private static final Logger log = LoggerFactory.getLogger(AuthenticationService.class);

	private final UserRepository users;
	private final PasswordEncoder passwordEncoder;
	private final AccessTokenService accessTokens;
	private final RefreshTokenService refreshTokens;
	private final AuthRateLimits rateLimits;
	private final Clock clock;
	// Compared against when the email is unknown, so response time does not reveal whether an account exists.
	private final String dummyHash;

	public AuthenticationService(UserRepository users, PasswordEncoder passwordEncoder, AccessTokenService accessTokens,
			RefreshTokenService refreshTokens, AuthRateLimits rateLimits, Clock clock) {
		this.users = users;
		this.passwordEncoder = passwordEncoder;
		this.accessTokens = accessTokens;
		this.refreshTokens = refreshTokens;
		this.rateLimits = rateLimits;
		this.clock = clock;
		this.dummyHash = passwordEncoder.encode("timing-equaliser-not-a-real-password");
	}

	/** Self-registration. The caller maps the public account type; {@link Role#ADMIN} is never accepted here. */
	@Transactional
	public AuthSession register(Role role, String email, String password, String displayName, String phone, String clientIp) {
		if (role == Role.ADMIN) {
			throw new ApiException(ErrorCode.FORBIDDEN, "Administrator accounts cannot be self-registered.");
		}
		rateLimits.checkRegistration(clientIp);
		String normalized = EmailAddress.normalize(email);
		if (users.existsByEmail(normalized)) {
			throw emailTaken();
		}
		User user = new User(normalized, passwordEncoder.encode(password), displayName.strip(), blankToNull(phone), role, clock.instant());
		try {
			users.saveAndFlush(user);
		}
		catch (DataIntegrityViolationException ex) {
			throw emailTaken(); // concurrent registration with the same email
		}
		log.info("User registered userId={} role={}", user.getId(), role);
		return startSession(user);
	}

	@Transactional
	public AuthSession login(String email, String password, String clientIp) {
		String normalized = EmailAddress.normalize(email);
		rateLimits.checkLogin(clientIp, normalized);
		User user = users.findByEmail(normalized).orElse(null);
		boolean matches = passwordEncoder.matches(password, user == null ? dummyHash : user.getPasswordHash());
		if (user == null || !matches) {
			log.info("Login failed ip={}", clientIp);
			throw new ApiException(ErrorCode.INVALID_CREDENTIALS, "Email or password is incorrect.");
		}
		if (!user.isActive()) {
			throw new ApiException(ErrorCode.ACCOUNT_SUSPENDED, "This account is suspended. Contact support.");
		}
		log.info("Login succeeded userId={}", user.getId());
		return startSession(user);
	}

	public AuthSession refresh(String rawRefreshToken) {
		RefreshTokenService.Rotation rotation = refreshTokens.rotate(rawRefreshToken);
		return new AuthSession(rotation.user(), accessTokens.issue(rotation.user()), rotation.refreshToken());
	}

	public void logout(String rawRefreshToken) {
		refreshTokens.revoke(rawRefreshToken);
	}

	private AuthSession startSession(User user) {
		return new AuthSession(user, accessTokens.issue(user), refreshTokens.startSession(user.getId()));
	}

	private static ApiException emailTaken() {
		return new ApiException(ErrorCode.EMAIL_ALREADY_REGISTERED, "An account with this email already exists.");
	}

	static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.strip();
	}
}
