package com.restaurantbooking.api.media;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.media.ImageService.ImageView;

/** Owner image endpoints of SPEC-002 §3.1. */
@RestController
@RequestMapping("/api/v1/owner/restaurants/{restaurantId}/images")
public class OwnerImageController {

	private final ImageService images;

	public OwnerImageController(ImageService images) {
		this.images = images;
	}

	public record AltTextInput(String altText) {
	}

	public record IdsInput(List<UUID> ids) {
	}

	@ApiDoc("List a restaurant's images")
	@GetMapping
	List<ImageView> list(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId) {
		return images.list(Actor.of(jwt), restaurantId);
	}

	@ApiDoc(value = "Upload an image", success = 201, errors = { 409, 413, 415 })
	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	ResponseEntity<ImageView> upload(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId,
			@RequestPart(name = "file", required = false) MultipartFile file,
			@RequestParam(name = "altText", required = false) String altText) {
		return ResponseEntity.status(HttpStatus.CREATED).body(images.upload(Actor.of(jwt), restaurantId, file, altText));
	}

	@ApiDoc("Change an image's description")
	@PatchMapping("/{imageId}")
	ImageView update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId, @PathVariable UUID imageId,
			@RequestBody AltTextInput body) {
		return images.updateAltText(Actor.of(jwt), restaurantId, imageId, body.altText());
	}

	@ApiDoc("Reorder images")
	@PutMapping("/order")
	List<ImageView> reorder(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId,
			@RequestBody IdsInput body) {
		return images.reorder(Actor.of(jwt), restaurantId, body.ids());
	}

	@ApiDoc("Choose the cover image")
	@PostMapping("/{imageId}/cover")
	List<ImageView> cover(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId,
			@PathVariable UUID imageId) {
		return images.setCover(Actor.of(jwt), restaurantId, imageId);
	}

	@ApiDoc("Delete an image")
	@DeleteMapping("/{imageId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId, @PathVariable UUID imageId) {
		images.delete(Actor.of(jwt), restaurantId, imageId);
	}
}
