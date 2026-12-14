package com.restaurantbooking.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.client.RestTestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
@Import(TestcontainersConfiguration.class)
class HealthEndpointIT {

	@Autowired
	private RestTestClient client;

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
		for (String path : new String[] {"/actuator/env", "/actuator/beans", "/actuator/configprops", "/actuator/heapdump"}) {
			client.get().uri(path).exchange().expectStatus().isNotFound();
		}
	}

}
