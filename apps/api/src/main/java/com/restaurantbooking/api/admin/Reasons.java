package com.restaurantbooking.api.admin;

import java.util.List;

import com.restaurantbooking.api.common.error.ApiException;

final class Reasons {

	record ReasonInput(String reason) {
	}

	private Reasons() {
	}

	/** A reason of 1 to 500 characters, trimmed. */
	static String require(ReasonInput body) {
		String reason = body == null || body.reason() == null ? "" : body.reason().strip();
		if (reason.isEmpty() || reason.codePointCount(0, reason.length()) > 500) {
			throw ApiException.validation(List.of(new ApiException.FieldError("reason", "must be 1 to 500 characters")));
		}
		return reason;
	}
}
