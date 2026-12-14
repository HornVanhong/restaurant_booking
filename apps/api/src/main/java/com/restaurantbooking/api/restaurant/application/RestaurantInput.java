package com.restaurantbooking.api.restaurant.application;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Create and PATCH body (SPEC-002 §3.1). Each accessor returns {@code null} when the property was absent (unchanged)
 * and {@code Optional.empty()} for JSON {@code null} (clears an optional field). Setters are called by Jackson only
 * for properties present in the JSON, which is what makes "absent" detectable (see BUG-002). There are deliberately
 * no status, owner, version or id properties, so such input is rejected as an unknown property.
 */
public final class RestaurantInput {

	private Optional<String> name;
	private Optional<String> slug;
	private Optional<String> description;
	private Optional<String> phone;
	private Optional<String> website;
	private Optional<Integer> priceLevel;
	private Optional<String> timeZone;
	private Optional<AddressInput> address;
	private Optional<List<UUID>> cuisineIds;

	public record AddressInput(String line, String locality, String province, BigDecimal latitude,
			BigDecimal longitude) {
	}

	public void setName(String value) {
		name = Optional.ofNullable(value);
	}

	public void setSlug(String value) {
		slug = Optional.ofNullable(value);
	}

	public void setDescription(String value) {
		description = Optional.ofNullable(value);
	}

	public void setPhone(String value) {
		phone = Optional.ofNullable(value);
	}

	public void setWebsite(String value) {
		website = Optional.ofNullable(value);
	}

	public void setPriceLevel(Integer value) {
		priceLevel = Optional.ofNullable(value);
	}

	public void setTimeZone(String value) {
		timeZone = Optional.ofNullable(value);
	}

	public void setAddress(AddressInput value) {
		address = Optional.ofNullable(value);
	}

	public void setCuisineIds(List<UUID> value) {
		cuisineIds = Optional.ofNullable(value);
	}

	public Optional<String> name() {
		return name;
	}

	public Optional<String> slug() {
		return slug;
	}

	public Optional<String> description() {
		return description;
	}

	public Optional<String> phone() {
		return phone;
	}

	public Optional<String> website() {
		return website;
	}

	public Optional<Integer> priceLevel() {
		return priceLevel;
	}

	public Optional<String> timeZone() {
		return timeZone;
	}

	public Optional<AddressInput> address() {
		return address;
	}

	public Optional<List<UUID>> cuisineIds() {
		return cuisineIds;
	}

	/** Names of the fields present in the request, for the audit log (values are never logged). */
	public List<String> providedFields() {
		List<String> fields = new ArrayList<>();
		add(fields, "name", name);
		add(fields, "slug", slug);
		add(fields, "description", description);
		add(fields, "phone", phone);
		add(fields, "website", website);
		add(fields, "priceLevel", priceLevel);
		add(fields, "timeZone", timeZone);
		add(fields, "address", address);
		add(fields, "cuisineIds", cuisineIds);
		return fields;
	}

	private static void add(List<String> fields, String name, Optional<?> value) {
		if (value != null) {
			fields.add(name);
		}
	}
}
