package com.restaurantbooking.api.audit;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.util.Set;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.audit.AuditLog.AuditEventView;
import com.restaurantbooking.api.audit.AuditLog.AuditFilter;
import com.restaurantbooking.api.common.web.Dates;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.PlatformTime;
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

	@ApiDoc(value = "Read the audit log", query = { "restaurantId", "action", "actorId", "from", "to", "page", "size" })
	@GetMapping
	PageResponse<AuditEventView> list(HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(),
				Set.of("restaurantId", "action", "actorId", "from", "to", "page", "size"));
		var restaurantId = params.uuid("restaurantId");
		var action = params.enumValue("action", AuditAction.class);
		var actorId = params.uuid("actorId");
		var from = Dates.parse(params, "from");
		var to = Dates.parse(params, "to");
		if (from != null && to != null && to.isBefore(from)) {
			params.error("to", "must not be before from");
		}
		int page = params.page();
		int size = params.size();
		params.validate();
		return audit.find(new AuditFilter(restaurantId, action, actorId, PlatformTime.startOf(from), PlatformTime.endOf(to)),
				page, size);
	}
}
