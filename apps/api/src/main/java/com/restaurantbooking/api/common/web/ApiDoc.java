package com.restaurantbooking.api.common.web;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * What the OpenAPI description says about an operation beyond what its signature shows (SPEC-007 §2.6). The common
 * statuses (400, 401, 403, 404) are derived; {@code errors} lists the ones only the code knows.
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface ApiDoc {

	/** One line saying what the operation does. */
	String value();

	/** Success statuses, when they differ from what the signature suggests. */
	int[] success() default {};

	int[] errors() default {};

	/** Query parameters the method reads from the request itself. A trailing {@code *} marks a required one. */
	String[] query() default {};
}
