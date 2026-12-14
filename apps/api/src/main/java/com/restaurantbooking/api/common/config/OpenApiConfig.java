package com.restaurantbooking.api.common.config;

import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;

import com.restaurantbooking.api.common.web.ApiDoc;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.ArraySchema;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;

/** OpenAPI document at /api/v1/docs (D-010, SPEC-007 §2.6). Served only when APP_API_DOCS_ENABLED=true. */
@Configuration(proxyBeanMethods = false)
class OpenApiConfig {

	/** Operations that need no access token (SecurityConfig), as "method path". */
	private static final List<String> PUBLIC = List.of("post /api/v1/auth/", "get /api/v1/restaurants",
			"get /api/v1/cuisines", "get /api/v1/media/");

	private static final String PROBLEM = "#/components/schemas/Problem";

	@Bean
	OpenAPI openApi() {
		return new OpenAPI()
				.info(new Info().title("Restaurant Booking Platform API").version("v1")
						.description("Errors use RFC 9457 Problem Details with a stable `code` property."))
				.servers(List.of(new Server().url("/")))
				.components(new Components().addSecuritySchemes("bearer",
						new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
				.addSecurityItem(new SecurityRequirement().addList("bearer"));
	}

	/** What the method itself tells: summary, statuses, and query parameters read from the request. */
	@Bean
	OperationCustomizer operationDocs() {
		return (operation, handler) -> {
			ApiDoc doc = handler.getMethodAnnotation(ApiDoc.class);
			if (doc == null) {
				return operation;
			}
			operation.setSummary(doc.value());
			if (doc.success().length > 0) {
				success(operation, doc.success());
			}
			for (String name : doc.query()) {
				boolean required = name.endsWith("*");
				String bare = required ? name.substring(0, name.length() - 1) : name;
				operation.addParametersItem(new Parameter().in("query").name(bare).required(required)
						.schema(bare.equals("page") || bare.equals("size") || bare.equals("partySize")
								? new IntegerSchema()
								: new StringSchema()));
			}
			TreeSet<Integer> errors = new TreeSet<>();
			for (var parameter : handler.getMethodParameters()) {
				if (parameter.hasParameterAnnotation(PathVariable.class)) {
					errors.add(400);
					errors.add(404);
				}
				if (parameter.hasParameterAnnotation(RequestBody.class)) {
					errors.add(400);
					errors.add(415);
				}
			}
			if (doc.query().length > 0) {
				errors.add(400);
			}
			for (int status : doc.errors()) {
				errors.add(status);
			}
			errors.forEach(status -> operation.getResponses().addApiResponse(String.valueOf(status), problem(status)));
			return operation;
		};
	}

	/** What the path tells: whether a token is needed, and the group the operation belongs to. */
	@Bean
	OpenApiCustomizer pathDocs() {
		return api -> {
			api.getComponents().addSchemas("Problem", problemSchema());
			api.getPaths().forEach((path, item) -> item.readOperationsMap().forEach((method, operation) -> {
				String key = method.name().toLowerCase() + " " + path;
				if (PUBLIC.stream().anyMatch(key::startsWith)) {
					operation.setSecurity(List.of());
				}
				else {
					operation.getResponses().addApiResponse("401", problem(401));
					operation.getResponses().addApiResponse("403", problem(403));
				}
				operation.getResponses().addApiResponse("default", response("Any other error"));
				operation.setTags(List.of(tag(path)));
			}));
		};
	}

	private static String tag(String path) {
		String[] parts = path.split("/");
		return switch (parts[3]) {
			case "auth" -> "Authentication";
			case "me" -> "Signed-in account";
			case "owner" -> "Restaurant owner";
			case "admin" -> "Administration";
			default -> "Public";
		};
	}

	/** Moves the generated success response to the statuses the method really sends. */
	private static void success(Operation operation, int[] statuses) {
		ApiResponses responses = operation.getResponses();
		ApiResponse generated = responses.remove("200");
		if (generated == null) {
			generated = responses.remove("201");
		}
		Content content = generated == null ? null : generated.getContent();
		for (int status : statuses) {
			ApiResponse response = new ApiResponse().description(HttpStatus.valueOf(status).getReasonPhrase());
			responses.addApiResponse(String.valueOf(status), status == 204 ? response : response.content(content));
		}
	}

	private static ApiResponse problem(int status) {
		return response(HttpStatus.valueOf(status).getReasonPhrase());
	}

	private static ApiResponse response(String description) {
		return new ApiResponse().description(description).content(new Content()
				.addMediaType("application/problem+json", new MediaType().schema(new Schema<>().$ref(PROBLEM))));
	}

	private static Schema<?> problemSchema() {
		ObjectSchema field = new ObjectSchema();
		field.addProperty("field", new StringSchema());
		field.addProperty("message", new StringSchema());
		ObjectSchema problem = new ObjectSchema();
		Map.of("type", "uri", "title", "", "detail", "", "instance", "uri", "code", "", "traceId", "")
				.entrySet().stream().sorted(Map.Entry.comparingByKey()).forEach(e -> problem.addProperty(e.getKey(),
						e.getValue().isEmpty() ? new StringSchema() : new StringSchema().format(e.getValue())));
		problem.addProperty("status", new IntegerSchema());
		problem.addProperty("errors", new ArraySchema().items(field));
		return problem;
	}
}
