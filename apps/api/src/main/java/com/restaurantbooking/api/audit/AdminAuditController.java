package com.restaurantbooking.api.audit;

import java.util.Set;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.audit.AuditLog.AuditEventView;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.QueryParams;

import jakarta.servlet.http.HttpServletRequest;

/** Audit review for administrators (NFR-008). {@code /api/v1/admin/**} requires ADMIN. */
@RestController
@RequestMapping("/api/v1/admin/audit-events")
public class AdminAuditController {

	private final AuditLog audit;

	public AdminAuditController(AuditLog audit) {
		this.audit = audit;
	}

	@GetMapping
	PageResponse<AuditEventView> list(HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), Set.of("restaurantId", "action", "page", "size"));
		var restaurantId = params.uuid("restaurantId");
		var action = params.enumValue("action", AuditAction.class);
		int page = params.page();
		int size = params.size();
		params.validate();
		return audit.find(restaurantId, action, page, size);
	}
}
