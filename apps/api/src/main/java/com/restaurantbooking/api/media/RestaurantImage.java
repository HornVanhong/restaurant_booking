package com.restaurantbooking.api.media;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "restaurant_images")
public class RestaurantImage {

	@Id
	private UUID id;

	@Column(name = "restaurant_id", nullable = false)
	private UUID restaurantId;

	@Column(name = "storage_key", nullable = false, unique = true, length = 64)
	private String storageKey;

	@Column(name = "content_type", nullable = false, length = 20)
	private String contentType;

	@Column(name = "byte_size", nullable = false)
	private int byteSize;

	@Column(name = "alt_text", nullable = false, length = 200)
	private String altText;

	@Column(nullable = false)
	private int position;

	@Column(name = "is_cover", nullable = false)
	private boolean cover;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected RestaurantImage() {
	}

	public RestaurantImage(UUID restaurantId, String storageKey, ImageType type, int byteSize, String altText,
			int position, boolean cover, Instant now) {
		this.id = UUID.randomUUID();
		this.restaurantId = restaurantId;
		this.storageKey = storageKey;
		this.contentType = type.contentType();
		this.byteSize = byteSize;
		this.altText = altText;
		this.position = position;
		this.cover = cover;
		this.createdAt = now;
	}

	public void setAltText(String altText) {
		this.altText = altText;
	}

	public void setPosition(int position) {
		this.position = position;
	}

	public UUID getId() {
		return id;
	}

	public UUID getRestaurantId() {
		return restaurantId;
	}

	public String getStorageKey() {
		return storageKey;
	}

	public String getContentType() {
		return contentType;
	}

	public int getByteSize() {
		return byteSize;
	}

	public String getAltText() {
		return altText;
	}

	public int getPosition() {
		return position;
	}

	public boolean isCover() {
		return cover;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
