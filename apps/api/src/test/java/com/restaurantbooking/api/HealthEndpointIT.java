package com.restaurantbooking.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class HealthEndpointIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Value("${app.auth.bootstrap-admin.email}")
	private String adminEmail;

	@Value("${app.auth.bootstrap-admin.password}")
	private String adminPassword;

	@Test
	void healthIsUp() {
		client.get().uri("/actuator/health").exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.status").isEqualTo("UP");
	}

	@Test
	void readinessIncludesDatabaseAndIsUp() {
		client.get().uri("/actuator/health/readiness").exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.status").isEqualTo("UP");
	}

	@Test
	void livenessIsUp() {
		client.get().uri("/actuator/health/liveness").exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.status").isEqualTo("UP");
	}

	@Test
	void healthDoesNotExposeComponentDetails() {
		client.get().uri("/actuator/health").exchange()
				.expectBody().jsonPath("$.components").doesNotExist();
	}

	@Test
	void sensitiveActuatorEndpointsAreNotExposed() {
		String admin = new TestApi(client, jdbc).login(adminEmail, adminPassword).bearer();
		for (String path : new String[] {"/actuator/env", "/actuator/beans", "/actuator/configprops", "/actuator/heapdump"}) {
			client.get().uri(path).exchange().expectStatus().isUnauthorized();
			// Not served even to an administrator: the endpoint is not exposed at all.
			client.get().uri(path).header("Authorization", admin).exchange().expectStatus().isNotFound();
		}
	}


	@Test
	void openApiDocumentIsPublishedWithAuthEndpoints() {
		client.get().uri("/api/v1/docs").exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.info.title").isEqualTo("Restaurant Booking Platform API")
				.jsonPath("$.paths['/api/v1/auth/login']").exists()
				.jsonPath("$.paths['/api/v1/me']").exists()
				.jsonPath("$.components.securitySchemes.bearer.scheme").isEqualTo("bearer");
	}

}
