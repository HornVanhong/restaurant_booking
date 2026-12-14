package com.restaurantbooking.api.restaurant.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.QueryParams;
import com.restaurantbooking.api.restaurant.application.CuisineService;
import com.restaurantbooking.api.restaurant.application.CuisineService.CuisineInput;
import com.restaurantbooking.api.restaurant.application.ModerationService;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.AdminRestaurantSummary;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.AdminRestaurantView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.CuisineView;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;

import jakarta.servlet.http.HttpServletRequest;

/** Administrator endpoints of SPEC-002 §3.2. {@code /api/v1/admin/**} requires ADMIN (SecurityConfig). */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminRestaurantController {

	private final ModerationService moderation;
	private final CuisineService cuisines;

	public AdminRestaurantController(ModerationService moderation, CuisineService cuisines) {
		this.moderation = moderation;
		this.cuisines = cuisines;
	}

	public record ReasonInput(String reason) {
	}

	@ApiDoc(value = "List restaurants by status", query = { "status", "q", "page", "size" })
	@GetMapping("/restaurants")
	PageResponse<AdminRestaurantSummary> list(HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), Set.of("status", "q", "page", "size"));
		RestaurantStatus status = params.enumValue("status", RestaurantStatus.class);
		String q = params.string("q", 1, 100);
		int page = params.page();
		int size = params.size();
		params.validate();
		return moderation.list(status, q, page, size);
	}

	@ApiDoc("Read a restaurant and its owners")
	@GetMapping("/restaurants/{id}")
	AdminRestaurantView get(@PathVariable UUID id) {
		return moderation.get(id);
	}

	@ApiDoc(value = "Approve a restaurant waiting for review", errors = 409)
	@PostMapping("/restaurants/{id}/approve")
	AdminRestaurantView approve(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return moderation.approve(Actor.of(jwt), id);
	}

	@ApiDoc(value = "Reject a restaurant with a reason", errors = 409)
	@PostMapping("/restaurants/{id}/reject")
	AdminRestaurantView reject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody ReasonInput body) {
		return moderation.reject(Actor.of(jwt), id, reason(body));
	}

	@ApiDoc(value = "Suspend a published restaurant", errors = 409)
	@PostMapping("/restaurants/{id}/suspend")
	AdminRestaurantView suspend(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody ReasonInput body) {
		return moderation.suspend(Actor.of(jwt), id, reason(body));
	}

	@ApiDoc(value = "Publish a suspended restaurant again", errors = 409)
	@PostMapping("/restaurants/{id}/reinstate")
	AdminRestaurantView reinstate(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return moderation.reinstate(Actor.of(jwt), id);
	}

	@ApiDoc("List cuisines")
	@GetMapping("/cuisines")
	List<CuisineView> cuisines() {
		return cuisines.list();
	}

	@ApiDoc(value = "Add a cuisine", success = 201, errors = 409)
	@PostMapping("/cuisines")
	ResponseEntity<CuisineView> createCuisine(@AuthenticationPrincipal Jwt jwt, @RequestBody CuisineInput body) {
		return ResponseEntity.status(HttpStatus.CREATED).body(cuisines.create(Actor.of(jwt), body));
	}

	@ApiDoc(value = "Rename a cuisine", errors = 409)
	@PatchMapping("/cuisines/{id}")
	CuisineView updateCuisine(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody CuisineInput body) {
		return cuisines.update(Actor.of(jwt), id, body);
	}

	@ApiDoc(value = "Delete an unused cuisine", errors = 409)
	@DeleteMapping("/cuisines/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteCuisine(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		cuisines.delete(Actor.of(jwt), id);
	}

	private static String reason(ReasonInput body) {
		String reason = body == null || body.reason() == null ? "" : body.reason().strip();
		if (reason.isEmpty() || reason.codePointCount(0, reason.length()) > 500) {
			throw ApiException.validation(List.of(new ApiException.FieldError("reason", "must be 1 to 500 characters")));
		}
		return reason;
	}
}
