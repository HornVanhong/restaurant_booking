package com.restaurantbooking.api.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import org.junit.jupiter.api.Test;

import com.restaurantbooking.api.support.Images;

/** TC-067: the image type comes from the leading bytes only. */
class ImageTypeDetectorTest {

	@Test
	void detectsSupportedFormats() {
		assertThat(ImageTypeDetector.detect(Images.jpeg())).contains(ImageType.JPEG);
		assertThat(ImageTypeDetector.detect(Images.png())).contains(ImageType.PNG);
		assertThat(ImageTypeDetector.detect(Images.webp())).contains(ImageType.WEBP);
	}

	@Test
	void rejectsOtherOrTruncatedContent() {
		assertThat(ImageTypeDetector.detect(Images.html())).isEmpty();
		assertThat(ImageTypeDetector.detect(Images.svg())).isEmpty();
		assertThat(ImageTypeDetector.detect(Images.pdf())).isEmpty();
		assertThat(ImageTypeDetector.detect("GIF89a....".getBytes(StandardCharsets.ISO_8859_1))).isEmpty();
		assertThat(ImageTypeDetector.detect("RIFF\0\0\0\0WAVE".getBytes(StandardCharsets.ISO_8859_1))).isEmpty();
		assertThat(ImageTypeDetector.detect(Arrays.copyOf(Images.png(), 7))).isEmpty();
		assertThat(ImageTypeDetector.detect(new byte[] { (byte) 0xFF, (byte) 0xD8 })).isEmpty();
		assertThat(ImageTypeDetector.detect(new byte[0])).isEmpty();
		assertThat(ImageTypeDetector.detect(null)).isEmpty();
	}
}
