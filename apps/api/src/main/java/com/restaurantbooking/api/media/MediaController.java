package com.restaurantbooking.api.media;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.util.concurrent.TimeUnit;

import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.common.error.ApiException;

/** Public image bytes (SPEC-002 §2.6). Keys are random and immutable, so responses are cached for a year. */
@RestController
public class MediaController {

	private final ImageService images;

	public MediaController(ImageService images) {
		this.images = images;
	}

	@ApiDoc(value = "Download a restaurant image", errors = 404)
	@GetMapping("/api/v1/media/{key:.+}")
	ResponseEntity<Resource> get(@PathVariable String key) {
		ImageService.MediaFile file = images.load(key).orElseThrow(ApiException::notFound);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(file.contentType()))
				.cacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable())
				.header("X-Content-Type-Options", "nosniff")
				.header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().build().toString())
				.body(file.resource());
	}
}
