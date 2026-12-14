package com.restaurantbooking.api.support;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** Minimal byte sequences that start with the real format signatures (content beyond the header is filler). */
public final class Images {

	private Images() {
	}

	public static byte[] jpeg() {
		return withHeader(new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0 }, 64);
	}

	public static byte[] png() {
		return withHeader(new byte[] { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A }, 64);
	}

	public static byte[] webp() {
		byte[] bytes = withHeader("RIFF\0\0\0\0WEBPVP8 ".getBytes(StandardCharsets.ISO_8859_1), 64);
		return bytes;
	}

	public static byte[] html() {
		return "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
	}

	public static byte[] svg() {
		return "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>".getBytes(StandardCharsets.UTF_8);
	}

	public static byte[] pdf() {
		return "%PDF-1.7\n%".getBytes(StandardCharsets.ISO_8859_1);
	}

	public static byte[] jpegOfSize(int size) {
		return withHeader(new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0 }, size);
	}

	private static byte[] withHeader(byte[] header, int size) {
		byte[] bytes = Arrays.copyOf(header, Math.max(size, header.length));
		for (int i = header.length; i < bytes.length; i++) {
			bytes[i] = (byte) (i % 251);
		}
		return bytes;
	}
}
