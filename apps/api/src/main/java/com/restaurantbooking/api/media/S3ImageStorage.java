package com.restaurantbooking.api.media;

import java.util.Optional;

import org.springframework.beans.factory.DisposableBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;

/**
 * Images as objects in a private bucket of any S3-compatible service (NFR-012, D-008). Browsers never reach the
 * bucket: the API reads the object and serves it.
 */
@Component
@ConditionalOnProperty(name = "app.media.storage", havingValue = "s3")
@EnableConfigurationProperties(MediaProperties.class)
class S3ImageStorage implements ImageStorage, DisposableBean {

	private final S3Client s3;
	private final String bucket;

	S3ImageStorage(MediaProperties properties) {
		MediaProperties.S3 settings = properties.s3();
		require(settings.endpoint() == null ? null : settings.endpoint().toString(), "APP_MEDIA_S3_ENDPOINT");
		require(settings.region(), "APP_MEDIA_S3_REGION");
		require(settings.bucket(), "APP_MEDIA_S3_BUCKET");
		require(settings.accessKey(), "APP_MEDIA_S3_ACCESS_KEY");
		require(settings.secretKey(), "APP_MEDIA_S3_SECRET_KEY");
		this.bucket = settings.bucket();
		this.s3 = S3Client.builder()
				.endpointOverride(settings.endpoint())
				.region(Region.of(settings.region()))
				.credentialsProvider(StaticCredentialsProvider
						.create(AwsBasicCredentials.create(settings.accessKey(), settings.secretKey())))
				// Works with any S3-compatible service, not only ones that resolve bucket host names.
				.forcePathStyle(true)
				.requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
				.responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
				.httpClientBuilder(UrlConnectionHttpClient.builder())
				.build();
	}

	private static void require(String value, String name) {
		if (value == null || value.isBlank()) {
			throw new IllegalStateException(name + " is required when APP_MEDIA_STORAGE is s3");
		}
	}

	@Override
	public void store(String key, byte[] bytes) {
		s3.putObject(r -> r.bucket(bucket).key(checked(key)), RequestBody.fromBytes(bytes));
	}

	@Override
	public Optional<Resource> load(String key) {
		try {
			return Optional.of(new ByteArrayResource(
					s3.getObjectAsBytes(r -> r.bucket(bucket).key(checked(key))).asByteArray()));
		}
		catch (NoSuchKeyException ex) {
			return Optional.empty();
		}
	}

	@Override
	public void delete(String key) {
		s3.deleteObject(r -> r.bucket(bucket).key(checked(key)));
	}

	@Override
	public void destroy() {
		s3.close();
	}

	private static String checked(String key) {
		if (!KEY.matcher(key).matches()) {
			throw new IllegalArgumentException("Invalid storage key");
		}
		return key;
	}
}
