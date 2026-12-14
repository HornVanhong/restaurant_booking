package com.restaurantbooking.api.menu;

import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "menu_sections")
public class MenuSection {

	@Id
	private UUID id;

	@Column(name = "restaurant_id", nullable = false)
	private UUID restaurantId;

	@Column(nullable = false, length = 80)
	private String name;

	@Column(length = 300)
	private String description;

	@Column(nullable = false)
	private int position;

	@Column(nullable = false)
	private boolean visible;

	protected MenuSection() {
	}

	public MenuSection(UUID restaurantId, int position) {
		this.id = UUID.randomUUID();
		this.restaurantId = restaurantId;
		this.position = position;
		this.visible = true;
	}

	public void setName(String name) {
		this.name = name;
	}

	public void setDescription(String description) {
		this.description = description;
	}

	public void setVisible(boolean visible) {
		this.visible = visible;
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

	public String getName() {
		return name;
	}

	public String getDescription() {
		return description;
	}

	public int getPosition() {
		return position;
	}

	public boolean isVisible() {
		return visible;
	}
}
