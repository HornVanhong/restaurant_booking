package com.restaurantbooking.api.docs;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.IntegrationTest;

/** TC-193: with APP_API_DOCS_ENABLED unset nothing describes the API. */
@IntegrationTest
class ApiDocsDisabledIT {

	@Autowired
	private RestTestClient client;

	@Test
	void theDescriptionAndItsPageAreNotServed() {
		for (String path : new String[] { "/api/v1/docs", "/api/v1/docs/ui", "/swagger-ui/index.html" }) {
			client.get().uri(path).exchange().expectStatus().isUnauthorized();
		}
	}
}
