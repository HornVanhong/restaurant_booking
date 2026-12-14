package com.restaurantbooking.api.common.error;

import java.util.List;

/** A business error that maps directly to a Problem Details response. */
public class ApiException extends RuntimeException {

	private final ErrorCode code;
	private final transient List<FieldError> fieldErrors;
	private final Long retryAfterSeconds;

	public ApiException(ErrorCode code, String detail) {
		this(code, detail, List.of(), null);
	}

	private ApiException(ErrorCode code, String detail, List<FieldError> fieldErrors, Long retryAfterSeconds) {
		super(detail, null, false, false);
		this.code = code;
		this.fieldErrors = List.copyOf(fieldErrors);
		this.retryAfterSeconds = retryAfterSeconds;
	}

	public static ApiException validation(List<FieldError> errors) {
		return new ApiException(ErrorCode.VALIDATION_FAILED, "One or more fields are invalid.", errors, null);
	}

	public static ApiException withErrors(ErrorCode code, String detail, List<FieldError> errors) {
		return new ApiException(code, detail, errors, null);
	}

	public static ApiException notFound() {
		return new ApiException(ErrorCode.NOT_FOUND, "The requested resource was not found.");
	}

	public static ApiException rateLimited(long retryAfterSeconds) {
		return new ApiException(ErrorCode.RATE_LIMITED, "Too many attempts. Try again later.", List.of(), retryAfterSeconds);
	}

	public ErrorCode code() {
		return code;
	}

	public List<FieldError> fieldErrors() {
		return fieldErrors;
	}

	public Long retryAfterSeconds() {
		return retryAfterSeconds;
	}

	public record FieldError(String field, String message) {
	}
}
