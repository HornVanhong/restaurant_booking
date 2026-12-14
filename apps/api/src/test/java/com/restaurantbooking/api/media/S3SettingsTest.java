package com.restaurantbooking.api.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;

/** TC-197: with S3 selected, a missing setting stops the start and no key is shown. */
class S3SettingsTest {

	private static MediaProperties with(String endpoint, String region, String bucket, String access, String secret) {
		return new MediaProperties("s3", Path.of("unused"), new MediaProperties.S3(
				endpoint == null ? null : URI.create(endpoint), region, bucket, access, secret));
	}

	@Test
	void namesTheMissingSetting() {
		String url = "http://storage.invalid";
		String[][] cases = { { null, "r", "b", "visible-access", "visible-secret", "APP_MEDIA_S3_ENDPOINT" },
				{ url, "", "b", "visible-access", "visible-secret", "APP_MEDIA_S3_REGION" },
				{ url, "r", null, "visible-access", "visible-secret", "APP_MEDIA_S3_BUCKET" },
				{ url, "r", "b", " ", "visible-secret", "APP_MEDIA_S3_ACCESS_KEY" },
				{ url, "r", "b", "visible-access", null, "APP_MEDIA_S3_SECRET_KEY" } };
		for (String[] c : cases) {
			assertThatThrownBy(() -> new S3ImageStorage(with(c[0], c[1], c[2], c[3], c[4])))
					.isInstanceOf(IllegalStateException.class).hasMessageContaining(c[5])
					.hasMessageNotContaining("visible");
		}
		assertThat(with(url, "r", "b", "visible-access", "visible-secret").toString()).doesNotContain("visible");
	}
}
