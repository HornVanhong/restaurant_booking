package com.restaurantbooking.api.admin;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.admin.AdminUserViews.CreatedAdmin;
import com.restaurantbooking.api.admin.AdminUserViews.UserDetail;
import com.restaurantbooking.api.admin.AdminUserViews.UserSummary;
import com.restaurantbooking.api.admin.Reasons.ReasonInput;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.QueryParams;
import com.restaurantbooking.api.identity.api.ValidEmail;
import com.restaurantbooking.api.identity.application.PasswordResetService.IssuedLink;
import com.restaurantbooking.api.identity.domain.AccountStatus;
import com.restaurantbooking.api.identity.domain.Role;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Account endpoints of SPEC-006 §3. Responses that carry a one-time token are not cacheable. */
@RestController
@RequestMapping("/api/v1/admin/users")
class AdminUserController {

	private final AdminUserService users;

	AdminUserController(AdminUserService users) {
		this.users = users;
	}

	record CreateAdminInput(@NotNull @ValidEmail String email, @NotBlank @Size(max = 100) String displayName) {
	}

	@ApiDoc(value = "Search accounts", query = { "q", "role", "status", "page", "size" })
	@GetMapping
	PageResponse<UserSummary> list(HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), Set.of("q", "role", "status", "page", "size"));
		String q = params.string("q", 1, 100);
		Role role = params.enumValue("role", Role.class);
		AccountStatus status = params.enumValue("status", AccountStatus.class);
		int page = params.page();
		int size = params.size();
		params.validate();
		return users.list(q, role, status, page, size);
	}

	@ApiDoc("Read an account")
	@GetMapping("/{id}")
	UserDetail get(@PathVariable UUID id) {
		return users.get(id);
	}

	@ApiDoc(value = "Create an administrator and a one-time password link", success = 201, errors = 409)
	@PostMapping
	ResponseEntity<CreatedAdmin> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateAdminInput body) {
		return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore())
				.body(users.createAdmin(Actor.of(jwt), body.email(), body.displayName()));
	}

	@ApiDoc(value = "Suspend an account and end its sessions", errors = 409)
	@PostMapping("/{id}/suspend")
	UserDetail suspend(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody ReasonInput body) {
		return users.suspend(Actor.of(jwt), id, Reasons.require(body));
	}

	@ApiDoc(value = "Reactivate a suspended account", errors = 409)
	@PostMapping("/{id}/reactivate")
	UserDetail reactivate(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return users.reactivate(Actor.of(jwt), id);
	}

	@ApiDoc(value = "Delete an account: remove its personal data", success = 204, errors = 409)
	@PostMapping("/{id}/delete")
	ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		users.delete(Actor.of(jwt), id);
		return ResponseEntity.noContent().build();
	}

	@ApiDoc(value = "Issue a one-time password link", errors = 409)
	@PostMapping("/{id}/password-reset")
	ResponseEntity<IssuedLink> passwordReset(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(users.issuePasswordLink(Actor.of(jwt), id));
	}
}
