package com.restaurantbooking.api.admin;

import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * An access token outlives a suspension by up to 15 minutes (SPEC-001 §2.4). For {@code /api/v1/admin/**} that window
 * is closed: every request checks that the account is still an active administrator (SPEC-006 §2.2).
 */
@Component
class ActiveAdminCheck implements HandlerInterceptor, WebMvcConfigurer {

	private final NamedParameterJdbcTemplate jdbc;

	ActiveAdminCheck(NamedParameterJdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	@Override
	public void addInterceptors(InterceptorRegistry registry) {
		registry.addInterceptor(this).addPathPatterns("/api/v1/admin/**");
	}

	@Override
	public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
		Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
		UUID id = UUID.fromString(((Jwt) principal).getSubject());
		List<String> status = jdbc.queryForList("SELECT status FROM users WHERE id = :id AND role = 'ADMIN'",
				new MapSqlParameterSource("id", id), String.class);
		if (status.isEmpty()) {
			throw new ApiException(ErrorCode.FORBIDDEN, "You do not have permission to perform this action.");
		}
		if (!"ACTIVE".equals(status.get(0))) {
			throw new ApiException(ErrorCode.ACCOUNT_SUSPENDED, "This account is suspended. Contact support.");
		}
		return true;
	}
}
