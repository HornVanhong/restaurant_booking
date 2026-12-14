package com.restaurantbooking.api.restaurant.domain;

import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Administrator-managed cuisine category (FR-022). The slug is fixed at creation. */
@Entity
@Table(name = "cuisines")
public class Cuisine {

	@Id
	private UUID id;

	@Column(nullable = false, unique = true, length = 60)
	private String slug;

	@Column(name = "name_en", nullable = false, length = 60)
	private String nameEn;

	@Column(name = "name_km", nullable = false, length = 60)
	private String nameKm;

	protected Cuisine() {
	}

	public Cuisine(String slug, String nameEn, String nameKm) {
		this.id = UUID.randomUUID();
		this.slug = slug;
		this.nameEn = nameEn;
		this.nameKm = nameKm;
	}

	public void rename(String nameEn, String nameKm) {
		this.nameEn = nameEn;
		this.nameKm = nameKm;
	}

	public UUID getId() {
		return id;
	}

	public String getSlug() {
		return slug;
	}

	public String getNameEn() {
		return nameEn;
	}

	public String getNameKm() {
		return nameKm;
	}
}
