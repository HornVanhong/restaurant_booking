package com.restaurantbooking.api.security;

import java.util.Map;
import java.util.TreeMap;

import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/** The `/api/v1` endpoints the application really maps, keyed `"METHOD /path/{var}"`. */
final class Endpoints {

	private Endpoints() {
	}

	static Map<String, HandlerMethod> mapped(RequestMappingHandlerMapping mappings) {
		Map<String, HandlerMethod> found = new TreeMap<>();
		mappings.getHandlerMethods().forEach((info, handler) -> {
			Class<?> type = handler.getBeanType();
			// Only the application's own controllers: not springdoc, not the test-only controller.
			if (!type.getName().startsWith("com.restaurantbooking.api.") || type.getName().contains(".support.")) {
				return;
			}
			for (var method : info.getMethodsCondition().getMethods()) {
				for (String path : info.getPatternValues()) {
					found.put(method.name() + " " + path.replace("{key:.+}", "{key}"), handler);
				}
			}
		});
		return found;
	}
}
