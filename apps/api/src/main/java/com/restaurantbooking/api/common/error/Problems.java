package com.restaurantbooking.api.common.error;

import java.net.URI;
import java.util.List;

import org.springframework.http.ProblemDetail;

/** Builds RFC 9457 Problem Details with the platform's {@code code} and {@code errors} properties. */
public final class Problems {

	private Problems() {
	}

	public static ProblemDetail of(ErrorCode code, String detail, String path) {
		ProblemDetail problem = ProblemDetail.forStatusAndDetail(code.status(), detail);
		problem.setTitle(code.title());
		problem.setProperty("code", code.name());
		if (path != null) {
			problem.setInstance(URI.create(path));
		}
		return problem;
	}

	public static ProblemDetail of(ApiException ex, String path) {
		ProblemDetail problem = of(ex.code(), ex.getMessage(), path);
		if (!ex.fieldErrors().isEmpty()) {
			problem.setProperty("errors", ex.fieldErrors());
		}
		return problem;
	}

	public static ProblemDetail validation(List<ApiException.FieldError> errors, String path) {
		return of(ApiException.validation(errors), path);
	}
}
