package com.restaurantbooking.api.menu;

import java.math.BigDecimal;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "menu_items")
public class MenuItem {

	@Id
	private UUID id;

	@Column(name = "restaurant_id", nullable = false)
	private UUID restaurantId;

	@Column(name = "section_id", nullable = false)
	private UUID sectionId;

	@Column(nullable = false, length = 120)
	private String name;

	@Column(length = 500)
	private String description;

	@Column(name = "price_amount", nullable = false, precision = 10, scale = 2)
	private BigDecimal priceAmount;

	@Column(name = "price_currency", nullable = false, length = 3)
	private String priceCurrency;

	@Column(nullable = false)
	private int position;

	@Column(nullable = false)
	private boolean visible;

	protected MenuItem() {
	}

	public MenuItem(UUID restaurantId, UUID sectionId, int position) {
		this.id = UUID.randomUUID();
		this.restaurantId = restaurantId;
		this.sectionId = sectionId;
		this.position = position;
		this.visible = true;
	}

	public void setName(String name) {
		this.name = name;
	}

	public void setDescription(String description) {
		this.description = description;
	}

	public void setPrice(Money price) {
		this.priceAmount = price.amount();
		this.priceCurrency = price.currency();
	}

	public void setVisible(boolean visible) {
		this.visible = visible;
	}

	public void setPosition(int position) {
		this.position = position;
	}

	public void moveTo(UUID sectionId, int position) {
		this.sectionId = sectionId;
		this.position = position;
	}

	public UUID getId() {
		return id;
	}

	public UUID getSectionId() {
		return sectionId;
	}

	public String getName() {
		return name;
	}

	public String getDescription() {
		return description;
	}

	public Money getPrice() {
		return new Money(priceAmount, priceCurrency);
	}

	public int getPosition() {
		return position;
	}

	public boolean isVisible() {
		return visible;
	}
}
