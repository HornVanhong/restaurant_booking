package com.restaurantbooking.api.common.web;

import java.util.List;

/** Paginated response shape of SPEC-002 §3 / D-010. */
public record PageResponse<T>(List<T> items, int page, int size, long totalElements, int totalPages) {

	public static <T> PageResponse<T> of(List<T> items, int page, int size, long total) {
		return new PageResponse<>(items, page, size, total, (int) ((total + size - 1) / size));
	}
}
