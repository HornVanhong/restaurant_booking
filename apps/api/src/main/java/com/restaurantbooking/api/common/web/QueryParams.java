package com.restaurantbooking.api.common.web;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.restaurantbooking.api.common.error.ApiException;

/**
 * Strict query-string reader: unknown or repeated parameters and invalid values become field errors, reported
 * together as {@code 400 VALIDATION_FAILED} (FR-003/FR-004 "unsupported filter or malformed query").
 */
public final class QueryParams {

	public static final int MAX_PAGE_SIZE = 100;

	private final Map<String, String[]> raw;
	private final List<ApiException.FieldError> errors = new ArrayList<>();

	public QueryParams(Map<String, String[]> raw, Set<String> allowed) {
		this.raw = raw;
		raw.forEach((name, values) -> {
			if (!allowed.contains(name)) {
				errors.add(new ApiException.FieldError(name, "is not a supported parameter"));
			}
			else if (values.length > 1) {
				errors.add(new ApiException.FieldError(name, "must be given at most once"));
			}
		});
	}

	public String string(String name) {
		String[] values = raw.get(name);
		return values == null || values.length != 1 ? null : values[0];
	}

	public String string(String name, int minLength, int maxLength) {
		String value = string(name);
		if (value != null) {
			int length = value.codePointCount(0, value.length());
			if (length < minLength || length > maxLength) {
				error(name, "must be " + minLength + " to " + maxLength + " characters");
				return null;
			}
		}
		return value;
	}

	public int integer(String name, int defaultValue, int min, int max) {
		String value = string(name);
		if (value == null) {
			return defaultValue;
		}
		try {
			int parsed = Integer.parseInt(value);
			if (parsed >= min && parsed <= max) {
				return parsed;
			}
		}
		catch (NumberFormatException ignored) {
			// reported below
		}
		error(name, "must be an integer from " + min + " to " + max);
		return defaultValue;
	}

	public UUID uuid(String name) {
		String value = string(name);
		if (value == null) {
			return null;
		}
		try {
			return UUID.fromString(value);
		}
		catch (IllegalArgumentException ex) {
			error(name, "must be a UUID");
			return null;
		}
	}

	public <E extends Enum<E>> E enumValue(String name, Class<E> type) {
		String value = string(name);
		if (value == null) {
			return null;
		}
		for (E constant : type.getEnumConstants()) {
			if (constant.name().equals(value)) {
				return constant;
			}
		}
		error(name, "is not a supported value");
		return null;
	}

	public int page() {
		return integer("page", 0, 0, 1_000_000);
	}

	public int size() {
		return integer("size", 20, 1, MAX_PAGE_SIZE);
	}

	public void error(String field, String message) {
		errors.add(new ApiException.FieldError(field, message));
	}

	public void validate() {
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
	}
}
