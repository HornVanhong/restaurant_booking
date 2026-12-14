package com.restaurantbooking.api.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Images;
import com.restaurantbooking.api.support.IntegrationTest;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

/**
 * NFR-012 (TC-195, TC-196) against versitygw, an S3 gateway that refuses requests without valid credentials.
 */
@IntegrationTest
class S3ImageStorageIT {

	private static final String BUCKET = "images";
	private static final String ACCESS = "test-access";
	private static final String SECRET = UUID.randomUUID().toString();

	@SuppressWarnings("resource") // lives as long as the cached application context
	private static final GenericContainer<?> STORAGE = new GenericContainer<>("versity/versitygw:v1.12.0")
			.withEnv("ROOT_ACCESS_KEY", ACCESS).withEnv("ROOT_SECRET_KEY", SECRET).withCommand("posix", "/tmp")
			.withExposedPorts(7070).waitingFor(Wait.forListeningPort());

	static {
		STORAGE.start();
		try (S3Client client = S3Client.builder().endpointOverride(endpoint()).region(Region.US_EAST_1)
				.forcePathStyle(true)
				.credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(ACCESS, SECRET)))
				.build()) {
			client.createBucket(r -> r.bucket(BUCKET));
		}
	}

	private static URI endpoint() {
		return URI.create("http://" + STORAGE.getHost() + ":" + STORAGE.getMappedPort(7070));
	}

	@DynamicPropertySource
	static void properties(DynamicPropertyRegistry registry) {
		registry.add("app.media.storage", () -> "s3");
		registry.add("app.media.s3.endpoint", () -> endpoint().toString());
		registry.add("app.media.s3.region", () -> "us-east-1");
		registry.add("app.media.s3.bucket", () -> BUCKET);
		registry.add("app.media.s3.access-key", () -> ACCESS);
		registry.add("app.media.s3.secret-key", () -> SECRET);
	}

	@Autowired
	private ImageStorage storage;

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private static int statusWithoutCredentials(String path) throws Exception {
		return HttpClient.newHttpClient().send(HttpRequest.newBuilder(endpoint().resolve(path)).build(),
				HttpResponse.BodyHandlers.discarding()).statusCode();
	}

	@Test
	void imagesLiveInThePrivateBucketAndAreServedByTheApi() throws Exception {
		assertThat(storage).isInstanceOf(S3ImageStorage.class);
		var venue = new Bookings(client, jdbc).venue(2);
		byte[] jpeg = Images.jpeg();
		Map<?, ?> image = new Bookings(client, jdbc).fx()
				.upload(venue.owner(), venue.id(), jpeg, "a.jpg", MediaType.IMAGE_JPEG, "Terrace").expectStatus()
				.isCreated().returnResult(Map.class).getResponseBody();
		String key = jdbc.queryForObject("SELECT storage_key FROM restaurant_images WHERE id = ?", String.class,
				UUID.fromString((String) image.get("id")));

		assertThat(storage.load(key).orElseThrow().getContentAsByteArray()).isEqualTo(jpeg);
		assertThat(statusWithoutCredentials("/" + BUCKET + "/" + key)).isEqualTo(403);
		assertThat(statusWithoutCredentials("/" + BUCKET)).isEqualTo(403);
		var served = client.get().uri("/api/v1/media/" + key).exchange().expectStatus().isOk()
				.expectHeader().contentType(MediaType.IMAGE_JPEG)
				.expectHeader().valueEquals("X-Content-Type-Options", "nosniff")
				.expectHeader().value("Cache-Control", v -> assertThat(v).contains("immutable"))
				.returnResult(byte[].class);
		assertThat(served.getResponseBody()).isEqualTo(jpeg);

		client.delete().uri(venue.ownerBase() + "/images/" + image.get("id"))
				.header("Authorization", venue.owner().bearer()).exchange().expectStatus().isNoContent();

		assertThat(storage.load(key)).isEmpty();
	}
}
