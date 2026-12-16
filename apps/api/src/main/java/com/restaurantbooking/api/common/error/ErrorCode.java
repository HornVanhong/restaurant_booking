package com.restaurantbooking.api.common.error;

import org.springframework.http.HttpStatus;

/** Stable, machine-readable error codes returned in the Problem Details {@code code} property (SPEC-001 §2.10). */
public enum ErrorCode {
	VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "Validation failed"),
	MALFORMED_REQUEST(HttpStatus.BAD_REQUEST, "Malformed request"),
	RESET_LINK_INVALID(HttpStatus.BAD_REQUEST, "Reset link invalid"),
	UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "Authentication required"),
	INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Invalid credentials"),
	REFRESH_TOKEN_INVALID(HttpStatus.UNAUTHORIZED, "Session expired"),
	REFRESH_TOKEN_REUSED(HttpStatus.UNAUTHORIZED, "Session revoked"),
	ACCOUNT_SUSPENDED(HttpStatus.FORBIDDEN, "Account suspended"),
	FORBIDDEN(HttpStatus.FORBIDDEN, "Forbidden"),
	CSRF_HEADER_MISSING(HttpStatus.FORBIDDEN, "Missing CSRF header"),
	NOT_FOUND(HttpStatus.NOT_FOUND, "Not found"),
	METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "Method not allowed"),
	UNSUPPORTED_MEDIA_TYPE(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported media type"),
	PAYLOAD_TOO_LARGE(HttpStatus.CONTENT_TOO_LARGE, "Payload too large"),
	EMAIL_ALREADY_REGISTERED(HttpStatus.CONFLICT, "Email already registered"),
	INVALID_STATUS_TRANSITION(HttpStatus.CONFLICT, "Invalid status transition"),
	CONCURRENT_MODIFICATION(HttpStatus.CONFLICT, "Concurrent modification"),
	SLUG_TAKEN(HttpStatus.CONFLICT, "Slug already in use"),
	CUISINE_NAME_TAKEN(HttpStatus.CONFLICT, "Cuisine name already in use"),
	CUISINE_IN_USE(HttpStatus.CONFLICT, "Cuisine in use"),
	IMAGE_LIMIT_REACHED(HttpStatus.CONFLICT, "Image limit reached"),
	MENU_LIMIT_REACHED(HttpStatus.CONFLICT, "Menu limit reached"),
	SLOT_UNAVAILABLE(HttpStatus.CONFLICT, "Slot unavailable"),
	OVERLAPPING_RESERVATION(HttpStatus.CONFLICT, "Overlapping reservation"),
	RESERVATION_LIMIT_REACHED(HttpStatus.CONFLICT, "Reservation limit reached"),
	CANCELLATION_WINDOW_PASSED(HttpStatus.CONFLICT, "Cancellation window passed"),
	TABLE_LABEL_TAKEN(HttpStatus.CONFLICT, "Table label already in use"),
	TABLE_IN_USE(HttpStatus.CONFLICT, "Table in use"),
	TABLE_LIMIT_REACHED(HttpStatus.CONFLICT, "Table limit reached"),
	TIME_ZONE_LOCKED(HttpStatus.CONFLICT, "Time zone locked"),
	RESTAURANT_NOT_PUBLISHED(HttpStatus.CONFLICT, "Restaurant not published"),
	TELEGRAM_DISABLED(HttpStatus.CONFLICT, "Telegram alerts not available"),
	TELEGRAM_CHAT_LIMIT(HttpStatus.CONFLICT, "Telegram chat limit reached"),
	PROFILE_INCOMPLETE(HttpStatus.UNPROCESSABLE_CONTENT, "Profile incomplete"),
	SLOT_NOT_OFFERED(HttpStatus.UNPROCESSABLE_CONTENT, "Slot not offered"),
	IDEMPOTENCY_KEY_REUSED(HttpStatus.UNPROCESSABLE_CONTENT, "Idempotency key reused"),
	RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "Too many requests"),
	INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Internal error");

	private final HttpStatus status;
	private final String title;

	ErrorCode(HttpStatus status, String title) {
		this.status = status;
		this.title = title;
	}

	public HttpStatus status() {
		return status;
	}

	public String title() {
		return title;
	}

	/** Fallback code for framework exceptions that only carry a status. */
	public static ErrorCode forStatus(int status) {
		return switch (status) {
			case 400 -> MALFORMED_REQUEST;
			case 401 -> UNAUTHENTICATED;
			case 403 -> FORBIDDEN;
			case 404 -> NOT_FOUND;
			case 405 -> METHOD_NOT_ALLOWED;
			case 413 -> PAYLOAD_TOO_LARGE;
			case 415 -> UNSUPPORTED_MEDIA_TYPE;
			case 429 -> RATE_LIMITED;
			default -> status >= 500 ? INTERNAL_ERROR : MALFORMED_REQUEST;
		};
	}
}
