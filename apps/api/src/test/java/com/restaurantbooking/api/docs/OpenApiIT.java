package com.restaurantbooking.api.docs;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.TreeSet;

import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.restaurantbooking.api.common.web.ApiDoc;
import com.restaurantbooking.api.support.IntegrationTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

/** The published API description (SPEC-007 §2.6). */
@IntegrationTest
@TestPropertySource(properties = { "APP_API_DOCS_ENABLED=true",
		"springdoc.packages-to-exclude=com.restaurantbooking.api.support",
		// A second context must not poll the shared Telegram stub (SPEC-011); the endpoints exist either way.
		"app.telegram.bot-token=" })
class OpenApiIT {

	/** Committed copy. Rewrite it with `./mvnw verify -Dopenapi.update=true` after an intended API change. */
	private static final Path SNAPSHOT = Path.of("../../docs/api/openapi.json");

	@Autowired
	private RestTestClient client;

	@Autowired
	@Qualifier("requestMappingHandlerMapping")
	private RequestMappingHandlerMapping mappings;

	private final JsonMapper json = JsonMapper.builder().enable(SerializationFeature.INDENT_OUTPUT).build();

	private JsonNode document() {
		byte[] body = client.get().uri("/api/v1/docs").exchange().expectStatus().isOk().returnResult(byte[].class)
				.getResponseBodyContent();
		return json.readTree(body);
	}

	@Test // TC-191
	void everyOperationIsDescribed() {
		JsonNode paths = document().get("paths");
		SoftAssertions softly = new SoftAssertions();
		int operations = 0;
		for (var path : paths.properties()) {
			for (var operation : path.getValue().properties()) {
				String name = operation.getKey().toUpperCase() + " " + path.getKey();
				JsonNode doc = operation.getValue();
				var statuses = new TreeSet<>(doc.get("responses").propertyNames());
				operations++;
				softly.assertThat(doc.path("summary").asString("")).as(name + " summary").isNotBlank();
				softly.assertThat(doc.path("tags").size()).as(name + " tag").isEqualTo(1);
				softly.assertThat(statuses).as(name).contains("default").anyMatch(s -> s.startsWith("2"));
				boolean open = doc.has("security") && doc.get("security").isEmpty();
				if (!open) {
					softly.assertThat(statuses).as(name + " refusals").contains("401", "403");
				}
				if (path.getKey().contains("{")) {
					softly.assertThat(statuses).as(name + " unknown id").contains("404");
				}
			}
		}
		softly.assertThat(operations).isEqualTo(80); // + owner-entered bookings (SPEC-010) and Telegram chats (SPEC-011)
		softly.assertThat(statusesOf(paths, "/api/v1/owner/restaurants/{id}/reservations", "post"))
				.contains("201", "200", "409", "422");
		softly.assertThat(statusesOf(paths, "/api/v1/auth/register", "post")).contains("201").doesNotContain("200");
		softly.assertThat(statusesOf(paths, "/api/v1/auth/logout", "post")).contains("204").doesNotContain("200");
		softly.assertThat(statusesOf(paths, "/api/v1/restaurants/{slug}/reservations", "post")).contains("201", "200",
				"409", "422");
		softly.assertThat(paths.at("/~1api~1v1~1restaurants/get/security").isEmpty()).isTrue();
		softly.assertThat(paths.at("/~1api~1v1~1restaurants/get/parameters").size()).isEqualTo(8);
		softly.assertAll();
		assertThat(Endpoint.undocumented(mappings)).as("handler methods without @ApiDoc").isEmpty();
	}

	@Test // TC-192
	void theCommittedCopyIsCurrent() throws Exception {
		JsonNode document = document();
		if (Boolean.getBoolean("openapi.update")) {
			Files.writeString(SNAPSHOT, json.writeValueAsString(document) + "\n");
		}
		assertThat(Files.exists(SNAPSHOT)).as("run with -Dopenapi.update=true").isTrue();
		assertThat(json.readTree(Files.readString(SNAPSHOT)))
				.as("docs/api/openapi.json is out of date: run ./mvnw verify -Dopenapi.update=true").isEqualTo(document);
	}

	private static TreeSet<String> statusesOf(JsonNode paths, String path, String method) {
		return new TreeSet<>(paths.get(path).get(method).get("responses").propertyNames());
	}

	private static final class Endpoint {

		static Map<?, ?> undocumented(RequestMappingHandlerMapping mappings) {
			return mappings.getHandlerMethods().entrySet().stream()
					.filter(e -> e.getValue().getBeanType().getName().startsWith("com.restaurantbooking.api.")
							&& !e.getValue().getBeanType().getName().contains(".support.")
							&& e.getValue().getMethodAnnotation(ApiDoc.class) == null)
					.collect(java.util.stream.Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
		}
	}
}
