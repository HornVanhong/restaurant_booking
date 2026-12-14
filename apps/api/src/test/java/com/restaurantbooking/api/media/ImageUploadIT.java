package com.restaurantbooking.api.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Images;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class ImageUploadIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	private MediaProperties media;

	private Restaurants fx;
	private TestApi.Session owner;
	private UUID restaurant;

	@BeforeEach
	void setUp() {
		fx = new Restaurants(client, jdbc);
		owner = fx.owner();
		restaurant = fx.create(owner, Map.of("name", "Images " + Restaurants.token()));
	}

	@Test // TC-063
	void jpegPngAndWebpAreStoredAndServedWithSafeHeaders() {
		byte[][] files = { Images.jpeg(), Images.png(), Images.webp() };
		String[] types = { "image/jpeg", "image/png", "image/webp" };
		for (int i = 0; i < files.length; i++) {
			Map<?, ?> image = fx.upload(owner, restaurant, files[i], "photo", MediaType.APPLICATION_OCTET_STREAM, "Photo " + i)
					.expectStatus().isCreated().returnResult(Map.class).getResponseBody();
			assertThat(image.get("cover")).isEqualTo(i == 0);
			assertThat(image.get("contentType")).isEqualTo(types[i]);
			String url = (String) image.get("url");
			assertThat(url).matches("/api/v1/media/[0-9a-f-]{36}\\.(jpg|png|webp)");

			byte[] served = client.get().uri(url).exchange().expectStatus().isOk()
					.expectHeader().contentType(types[i])
					.expectHeader().valueEquals("X-Content-Type-Options", "nosniff")
					.expectHeader().valueEquals("Cache-Control", "max-age=31536000, public, immutable")
					.expectHeader().valueEquals("Content-Disposition", "inline")
					.returnResult(byte[].class).getResponseBody();
			assertThat(served).isEqualTo(files[i]);
		}
	}

	@Test // TC-064
	void filesThatAreNotSupportedImagesAreRejectedAndNothingIsStored() throws IOException {
		long filesBefore = fileCount();
		for (byte[] content : new byte[][] { Images.html(), Images.svg(), Images.pdf() }) {
			fx.upload(owner, restaurant, content, "photo.jpg", MediaType.IMAGE_JPEG, "Looks like a photo")
					.expectStatus().isEqualTo(415).expectBody().jsonPath("$.code").isEqualTo("UNSUPPORTED_MEDIA_TYPE");
		}
		assertThat(jdbc.queryForObject("SELECT count(*) FROM restaurant_images WHERE restaurant_id = ?", Integer.class,
				restaurant)).isZero();
		assertThat(fileCount()).isEqualTo(filesBefore);
	}

	@Test // TC-065
	void sizeAndCountLimitsAndAltTextAreEnforced() {
		fx.upload(owner, restaurant, Images.jpegOfSize(5 * 1024 * 1024 + 1), "big.jpg", MediaType.IMAGE_JPEG, "Big")
				.expectStatus().isEqualTo(413).expectBody().jsonPath("$.code").isEqualTo("PAYLOAD_TOO_LARGE");
		fx.upload(owner, restaurant, Images.jpegOfSize(5 * 1024 * 1024), "max.jpg", MediaType.IMAGE_JPEG, "Exactly 5 MB")
				.expectStatus().isCreated();
		fx.upload(owner, restaurant, Images.jpeg(), "a.jpg", MediaType.IMAGE_JPEG, null).expectStatus().isBadRequest()
				.expectBody().jsonPath("$.errors[0].field").isEqualTo("altText");
		fx.upload(owner, restaurant, Images.jpeg(), "a.jpg", MediaType.IMAGE_JPEG, "   ").expectStatus().isBadRequest();
		fx.upload(owner, restaurant, null, null, null, "No file").expectStatus().isBadRequest();

		for (int i = 1; i < ImageService.MAX_IMAGES; i++) {
			fx.upload(owner, restaurant, Images.png(), "p.png", MediaType.IMAGE_PNG, "Photo " + i).expectStatus().isCreated();
		}
		fx.upload(owner, restaurant, Images.png(), "p.png", MediaType.IMAGE_PNG, "One too many")
				.expectStatus().isEqualTo(409).expectBody().jsonPath("$.code").isEqualTo("IMAGE_LIMIT_REACHED");
		assertThat(jdbc.queryForObject("SELECT count(*) FROM restaurant_images WHERE restaurant_id = ?", Integer.class,
				restaurant)).isEqualTo(ImageService.MAX_IMAGES);
	}

	private long fileCount() throws IOException {
		Path dir = media.dir().toAbsolutePath();
		try (Stream<Path> files = Files.list(dir)) {
			return files.count();
		}
	}
}
