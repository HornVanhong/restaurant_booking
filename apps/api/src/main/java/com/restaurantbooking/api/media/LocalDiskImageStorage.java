package com.restaurantbooking.api.media;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Optional;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

/** Stores images as files named by their key in {@code app.media.dir}. */
@Component
@ConditionalOnProperty(name = "app.media.storage", havingValue = "local", matchIfMissing = true)
@EnableConfigurationProperties(MediaProperties.class)
class LocalDiskImageStorage implements ImageStorage {

	private final Path dir;

	LocalDiskImageStorage(MediaProperties properties) throws IOException {
		this.dir = properties.dir().toAbsolutePath().normalize();
		Files.createDirectories(dir);
	}

	@Override
	public void store(String key, byte[] bytes) {
		try {
			Files.write(resolve(key), bytes, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
		}
		catch (IOException ex) {
			throw new UncheckedIOException("Could not store image", ex);
		}
	}

	@Override
	public Optional<Resource> load(String key) {
		Path file = resolve(key);
		return Files.isRegularFile(file) ? Optional.of(new FileSystemResource(file)) : Optional.empty();
	}

	@Override
	public void delete(String key) {
		try {
			Files.deleteIfExists(resolve(key));
		}
		catch (IOException ex) {
			throw new UncheckedIOException("Could not delete image", ex);
		}
	}

	private Path resolve(String key) {
		if (!KEY.matcher(key).matches()) {
			throw new IllegalArgumentException("Invalid storage key");
		}
		return dir.resolve(key);
	}
}
