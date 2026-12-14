package com.restaurantbooking.api.media;

import java.net.URI;
import java.nio.file.Path;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * {@code app.media}: {@code storage} is {@code local} (files in {@code dir}) or {@code s3} (NFR-012, SPEC-008 §2.2).
 */
@ConfigurationProperties("app.media")
public record MediaProperties(@DefaultValue("local") String storage, @DefaultValue("./var/media") Path dir,
		@DefaultValue S3 s3) {

	public record S3(URI endpoint, String region, String bucket, String accessKey, String secretKey) {

		@Override
		public String toString() {
			return "S3[endpoint=" + endpoint + ", region=" + region + ", bucket=" + bucket + "]"; // never the keys
		}
	}
}
