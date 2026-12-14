package com.restaurantbooking.api.support;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Test classpath only: lets TC-029 check that an unexpected exception does not leak internals. */
@RestController
class FailingTestController {

	@GetMapping("/api/v1/test-support/failure")
	String fail() {
		throw new IllegalStateException("SELECT secret FROM internal_table -- must never reach the client");
	}
}
