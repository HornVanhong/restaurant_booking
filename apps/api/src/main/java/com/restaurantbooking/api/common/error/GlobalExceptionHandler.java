package com.restaurantbooking.api.common.error;

import java.net.URI;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Turns every exception raised in a controller into Problem Details (NFR-005). Framework exceptions keep their
 * status; responses never include stack traces, exception class names, or SQL.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	@ExceptionHandler(ApiException.class)
	ResponseEntity<ProblemDetail> handleApi(ApiException ex, HttpServletRequest request) {
		ResponseEntity.BodyBuilder builder = ResponseEntity.status(ex.code().status());
		if (ex.retryAfterSeconds() != null) {
			builder.header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.retryAfterSeconds()));
		}
		return builder.body(Problems.of(ex, request.getRequestURI()));
	}

	// Method-level security failures raised inside controllers/services (filter-level ones use SecurityConfig handlers).
	@ExceptionHandler(AccessDeniedException.class)
	ResponseEntity<ProblemDetail> handleAccessDenied(AccessDeniedException ex, HttpServletRequest request) {
		return ResponseEntity.status(ErrorCode.FORBIDDEN.status()).body(Problems.of(ErrorCode.FORBIDDEN,
				"You do not have permission to perform this action.", request.getRequestURI()));
	}

	@ExceptionHandler(AuthenticationException.class)
	ResponseEntity<ProblemDetail> handleAuthentication(AuthenticationException ex, HttpServletRequest request) {
		return ResponseEntity.status(ErrorCode.UNAUTHENTICATED.status()).header(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
				.body(Problems.of(ErrorCode.UNAUTHENTICATED, "Authentication is required.", request.getRequestURI()));
	}

	@ExceptionHandler(OptimisticLockingFailureException.class)
	ResponseEntity<ProblemDetail> handleOptimisticLock(OptimisticLockingFailureException ex, HttpServletRequest request) {
		return ResponseEntity.status(ErrorCode.CONCURRENT_MODIFICATION.status()).body(Problems.of(
				ErrorCode.CONCURRENT_MODIFICATION, "The resource was changed by another request. Reload and try again.",
				request.getRequestURI()));
	}

	@ExceptionHandler(Exception.class)
	ResponseEntity<ProblemDetail> handleUnexpected(Exception ex, HttpServletRequest request) {
		String traceId = UUID.randomUUID().toString();
		log.error("Unhandled exception traceId={} path={}", traceId, request.getRequestURI(), ex);
		ProblemDetail problem = Problems.of(ErrorCode.INTERNAL_ERROR, "An unexpected error occurred.", request.getRequestURI());
		problem.setProperty("traceId", traceId);
		return ResponseEntity.internalServerError().body(problem);
	}

	@Override
	protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		List<ApiException.FieldError> errors = ex.getBindingResult().getFieldErrors().stream()
				.map(e -> new ApiException.FieldError(e.getField(), e.getDefaultMessage()))
				.sorted(Comparator.comparing(ApiException.FieldError::field))
				.toList();
		return ResponseEntity.badRequest().body(Problems.validation(errors, path(request)));
	}

	@Override
	protected ResponseEntity<Object> handleHandlerMethodValidationException(HandlerMethodValidationException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		List<ApiException.FieldError> errors = ex.getParameterValidationResults().stream()
				.flatMap(r -> r.getResolvableErrors().stream()
						.map(e -> new ApiException.FieldError(r.getMethodParameter().getParameterName(), e.getDefaultMessage())))
				.toList();
		return ResponseEntity.badRequest().body(Problems.validation(errors, path(request)));
	}

	@Override
	protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		// Covers malformed JSON, wrong types, and unknown properties (mass-assignment guard). No parser details leak.
		return ResponseEntity.badRequest().body(Problems.of(ErrorCode.MALFORMED_REQUEST,
				"The request body is malformed or contains fields that are not allowed.", path(request)));
	}

	@Override
	protected ResponseEntity<Object> handleExceptionInternal(Exception ex, Object body, HttpHeaders headers,
			HttpStatusCode statusCode, WebRequest request) {
		ErrorCode code = ErrorCode.forStatus(statusCode.value());
		ProblemDetail problem = body instanceof ProblemDetail pd ? pd : ProblemDetail.forStatus(statusCode);
		problem.setTitle(code.title());
		problem.setProperty("code", code.name());
		problem.setInstance(URI.create(path(request)));
		if (statusCode.is5xxServerError()) {
			problem.setDetail("An unexpected error occurred.");
		}
		return super.handleExceptionInternal(ex, problem, headers, statusCode, request);
	}

	private static String path(WebRequest request) {
		return request instanceof ServletWebRequest swr ? swr.getRequest().getRequestURI() : "";
	}
}
