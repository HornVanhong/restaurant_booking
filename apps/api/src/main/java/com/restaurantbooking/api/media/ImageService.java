package com.restaurantbooking.api.media;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Clock;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.RestaurantAccess;
import com.restaurantbooking.api.restaurant.application.RestaurantViews;

/** Restaurant photos (FR-021, SPEC-002 §2.6). */
@Service
public class ImageService {

	public static final int MAX_IMAGES = 20;
	private static final String TARGET = "IMAGE";

	private final RestaurantAccess access;
	private final RestaurantImageRepository images;
	private final ImageStorage storage;
	private final AuditLog audit;
	private final Clock clock;

	ImageService(RestaurantAccess access, RestaurantImageRepository images, ImageStorage storage, AuditLog audit,
			Clock clock) {
		this.access = access;
		this.images = images;
		this.storage = storage;
		this.audit = audit;
		this.clock = clock;
	}

	public record ImageView(UUID id, String url, String altText, int position, boolean cover, String contentType,
			int byteSize) {

		static ImageView of(RestaurantImage i) {
			return new ImageView(i.getId(), RestaurantViews.MEDIA_PATH + i.getStorageKey(), i.getAltText(),
					i.getPosition(), i.isCover(), i.getContentType(), i.getByteSize());
		}
	}

	public record MediaFile(Resource resource, String contentType) {
	}

	@Transactional(readOnly = true)
	public List<ImageView> list(Actor actor, UUID restaurantId) {
		access.requireOwned(restaurantId, actor);
		return views(restaurantId);
	}

	/** For an administrator's review; the caller has checked that the restaurant exists. */
	@Transactional(readOnly = true)
	public List<ImageView> forReview(UUID restaurantId) {
		return views(restaurantId);
	}

	@Transactional
	public ImageView upload(Actor actor, UUID restaurantId, MultipartFile file, String altTextInput) {
		String altText = altText(altTextInput);
		if (file == null || file.isEmpty()) {
			throw ApiException.validation(List.of(new FieldError("file", "is required")));
		}
		// Lock the restaurant row: concurrent uploads are serialised, so the limit cannot be exceeded (TC-069).
		access.requireOwnedForUpdate(restaurantId, actor);
		long count = images.countByRestaurantId(restaurantId);
		if (count >= MAX_IMAGES) {
			throw new ApiException(ErrorCode.IMAGE_LIMIT_REACHED,
					"A restaurant can have at most " + MAX_IMAGES + " images.");
		}
		byte[] bytes = read(file);
		ImageType type = ImageTypeDetector.detect(bytes).orElseThrow(() -> new ApiException(
				ErrorCode.UNSUPPORTED_MEDIA_TYPE, "Only JPEG, PNG and WebP images are accepted."));

		String key = UUID.randomUUID() + "." + type.extension();
		storage.store(key, bytes);
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCompletion(int status) {
				if (status != STATUS_COMMITTED) {
					storage.delete(key); // nothing is kept when the database insert does not commit
				}
			}
		});
		RestaurantImage image = images.saveAndFlush(new RestaurantImage(restaurantId, key, type, bytes.length, altText,
				images.maxPosition(restaurantId) + 1, count == 0, clock.instant()));
		audit.record(actor, AuditAction.IMAGE_ADDED, TARGET, image.getId(), restaurantId,
				Map.of("contentType", type.contentType(), "byteSize", bytes.length));
		return ImageView.of(image);
	}

	@Transactional
	public ImageView updateAltText(Actor actor, UUID restaurantId, UUID imageId, String altTextInput) {
		access.requireOwned(restaurantId, actor);
		RestaurantImage image = find(restaurantId, imageId);
		image.setAltText(altText(altTextInput));
		audit.record(actor, AuditAction.IMAGE_UPDATED, TARGET, imageId, restaurantId, Map.of("fields", List.of("altText")));
		return ImageView.of(image);
	}

	@Transactional
	public List<ImageView> reorder(Actor actor, UUID restaurantId, List<UUID> ids) {
		access.requireOwnedForUpdate(restaurantId, actor);
		List<RestaurantImage> current = images.findOrdered(restaurantId);
		requirePermutation(ids, current.stream().map(RestaurantImage::getId).toList());
		Map<UUID, RestaurantImage> byId = new java.util.HashMap<>();
		current.forEach(i -> byId.put(i.getId(), i));
		for (int i = 0; i < ids.size(); i++) {
			byId.get(ids.get(i)).setPosition(i);
		}
		images.flush();
		audit.record(actor, AuditAction.IMAGES_REORDERED, TARGET, restaurantId, restaurantId, Map.of());
		return views(restaurantId);
	}

	@Transactional
	public List<ImageView> setCover(Actor actor, UUID restaurantId, UUID imageId) {
		access.requireOwnedForUpdate(restaurantId, actor);
		find(restaurantId, imageId);
		images.clearCover(restaurantId);
		images.setCover(imageId);
		audit.record(actor, AuditAction.IMAGE_COVER_SET, TARGET, imageId, restaurantId, Map.of());
		return views(restaurantId);
	}

	@Transactional
	public void delete(Actor actor, UUID restaurantId, UUID imageId) {
		access.requireOwnedForUpdate(restaurantId, actor);
		RestaurantImage image = find(restaurantId, imageId);
		String key = image.getStorageKey();
		boolean wasCover = image.isCover();
		images.delete(image);
		images.flush();
		if (wasCover) {
			images.findOrdered(restaurantId).stream().findFirst().ifPresent(next -> images.setCover(next.getId()));
		}
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCommit() {
				storage.delete(key);
			}
		});
		audit.record(actor, AuditAction.IMAGE_REMOVED, TARGET, imageId, restaurantId, Map.of());
	}

	/** Public read of any stored image by its server-generated key (SPEC-002 §2.6, owner choice 3). */
	@Transactional(readOnly = true)
	public Optional<MediaFile> load(String key) {
		if (!ImageStorage.KEY.matcher(key).matches()) {
			return Optional.empty();
		}
		return images.findByStorageKey(key)
				.flatMap(image -> storage.load(key).map(resource -> new MediaFile(resource, image.getContentType())));
	}

	static void requirePermutation(List<UUID> ids, List<UUID> current) {
		if (ids == null || ids.size() != current.size() || new HashSet<>(ids).size() != ids.size()
				|| !new HashSet<>(current).equals(new HashSet<>(ids))) {
			throw ApiException.validation(List.of(new FieldError("ids", "must list every current id exactly once")));
		}
	}

	private List<ImageView> views(UUID restaurantId) {
		return images.findOrdered(restaurantId).stream().map(ImageView::of).toList();
	}

	private RestaurantImage find(UUID restaurantId, UUID imageId) {
		return images.findByIdAndRestaurantId(imageId, restaurantId).orElseThrow(ApiException::notFound);
	}

	private static String altText(String input) {
		String text = input == null ? "" : input.strip();
		if (text.isEmpty() || text.codePointCount(0, text.length()) > 200) {
			throw ApiException.validation(List.of(new FieldError("altText", "must be 1 to 200 characters")));
		}
		return text;
	}

	private static byte[] read(MultipartFile file) {
		try {
			return file.getBytes();
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}
}
