package com.restaurantbooking.api.common.config;

import java.io.IOException;
import java.time.Duration;

import javax.crypto.SecretKey;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;

import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.error.Problems;
import com.restaurantbooking.api.identity.application.AccessTokenService;
import com.restaurantbooking.api.identity.application.AuthProperties;
import com.restaurantbooking.api.identity.application.JwtKeys;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

/** Stateless bearer-token security and the role rules of SPEC-001 §2.9 and SPEC-002 §3.3. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(AuthProperties.class)
class SecurityConfig {

	@Bean
	SecurityFilterChain apiSecurity(HttpSecurity http, JsonMapper json,
			org.springframework.core.env.Environment env) throws Exception {
		boolean docsEnabled = env.getProperty("springdoc.api-docs.enabled", Boolean.class, false);
		AuthenticationEntryPoint unauthenticated = (request, response, ex) -> {
			response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
			write(json, request, response, ErrorCode.UNAUTHENTICATED, "Authentication is required.");
		};
		AccessDeniedHandler forbidden = (request, response, ex) ->
				write(json, request, response, ErrorCode.FORBIDDEN, "You do not have permission to perform this action.");

		http
			.csrf(csrf -> csrf.disable()) // stateless API; cookie endpoints use SameSite=Strict + X-CSRF-Guard
			.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
			.httpBasic(b -> b.disable())
			.formLogin(f -> f.disable())
			.logout(l -> l.disable())
			.requestCache(c -> c.disable())
			.authorizeHttpRequests(auth -> {
				auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login",
						"/api/v1/auth/refresh", "/api/v1/auth/logout", "/api/v1/auth/password-reset").permitAll();
				auth.requestMatchers("/actuator/health", "/actuator/health/**", "/actuator/info").permitAll();
				auth.requestMatchers("/error").permitAll();
				if (docsEnabled) {
					auth.requestMatchers("/api/v1/docs", "/api/v1/docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll();
				}
				// Booking and own reservations: customers only (SPEC-003 §2.8; D-004 no guest booking).
				auth.requestMatchers(HttpMethod.POST, "/api/v1/restaurants/*/reservations").hasRole("CUSTOMER");
				auth.requestMatchers("/api/v1/me/reservations", "/api/v1/me/reservations/**").hasRole("CUSTOMER");
				// Public discovery, availability and images (SPEC-002 §3.3, SPEC-003 §3.3); read-only.
				auth.requestMatchers(HttpMethod.GET, "/api/v1/restaurants", "/api/v1/restaurants/**", "/api/v1/cuisines",
						"/api/v1/media/**").permitAll();
				auth.requestMatchers("/api/v1/admin/**").hasRole("ADMIN");
				auth.requestMatchers("/api/v1/owner/**").hasRole("RESTAURANT_OWNER");
				auth.anyRequest().authenticated();
			})
			.exceptionHandling(e -> e.authenticationEntryPoint(unauthenticated).accessDeniedHandler(forbidden))
			.oauth2ResourceServer(rs -> rs
				.jwt(jwt -> jwt.jwtAuthenticationConverter(roleConverter()))
				.authenticationEntryPoint(unauthenticated)
				.accessDeniedHandler(forbidden));
		return http.build();
	}

	@Bean
	JwtEncoder jwtEncoder(AuthProperties properties) {
		SecretKey key = JwtKeys.hmacKey(properties.jwt().secret());
		return NimbusJwtEncoder.withSecretKey(key).algorithm(MacAlgorithm.HS256).build();
	}

	@Bean
	JwtDecoder jwtDecoder(AuthProperties properties) {
		NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(JwtKeys.hmacKey(properties.jwt().secret()))
				.macAlgorithm(MacAlgorithm.HS256)
				.build();
		OAuth2TokenValidator<Jwt> validator = new DelegatingOAuth2TokenValidator<>(
				new JwtTimestampValidator(Duration.ofSeconds(60)),
				new JwtIssuerValidator(properties.jwt().issuer()));
		decoder.setJwtValidator(validator);
		return decoder;
	}

	private static JwtAuthenticationConverter roleConverter() {
		JwtGrantedAuthoritiesConverter authorities = new JwtGrantedAuthoritiesConverter();
		authorities.setAuthoritiesClaimName(AccessTokenService.ROLE_CLAIM);
		authorities.setAuthorityPrefix("ROLE_");
		JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
		converter.setJwtGrantedAuthoritiesConverter(authorities);
		return converter;
	}

	private static void write(JsonMapper json, HttpServletRequest request, HttpServletResponse response,
			ErrorCode code, String detail) throws IOException {
		ProblemDetail problem = Problems.of(code, detail, request.getRequestURI());
		response.setStatus(code.status().value());
		response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		json.writeValue(response.getOutputStream(), problem);
	}
}
