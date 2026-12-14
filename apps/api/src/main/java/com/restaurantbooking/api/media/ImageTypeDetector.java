package com.restaurantbooking.api.media;

import java.util.Optional;

/**
 * Decides the image type from the file's leading bytes only (SPEC-002 §2.6). The client's declared content type and
 * file name are never trusted.
 */
public final class ImageTypeDetector {

	private static final byte[] JPEG = { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF };
	private static final byte[] PNG = { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A };
	private static final byte[] RIFF = { 'R', 'I', 'F', 'F' };
	private static final byte[] WEBP = { 'W', 'E', 'B', 'P' };

	private ImageTypeDetector() {
	}

	public static Optional<ImageType> detect(byte[] bytes) {
		if (bytes == null) {
			return Optional.empty();
		}
		if (startsWith(bytes, 0, JPEG)) {
			return Optional.of(ImageType.JPEG);
		}
		if (startsWith(bytes, 0, PNG)) {
			return Optional.of(ImageType.PNG);
		}
		if (startsWith(bytes, 0, RIFF) && startsWith(bytes, 8, WEBP)) {
			return Optional.of(ImageType.WEBP);
		}
		return Optional.empty();
	}

	private static boolean startsWith(byte[] bytes, int offset, byte[] prefix) {
		if (bytes.length < offset + prefix.length) {
			return false;
		}
		for (int i = 0; i < prefix.length; i++) {
			if (bytes[offset + i] != prefix[i]) {
				return false;
			}
		}
		return true;
	}
}
