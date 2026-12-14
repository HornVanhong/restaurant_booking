package com.restaurantbooking.api.restaurant.application;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;

import org.springframework.stereotype.Component;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.identity.api.AuthDtos;
import com.restaurantbooking.api.restaurant.application.RestaurantInput.AddressInput;
import com.restaurantbooking.api.restaurant.domain.Cuisine;
import com.restaurantbooking.api.restaurant.domain.Province;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.Slugs;
import com.restaurantbooking.api.restaurant.domain.TimeZones;
import com.restaurantbooking.api.restaurant.infrastructure.CuisineRepository;

/**
 * Validates every field of a {@link RestaurantInput} (SPEC-002 §2.4) and applies the changes only when all fields
 * are valid. Errors for all fields are reported together.
 */
@Component
class RestaurantProfileEditor {

	static final int MAX_CUISINES = 5;

	private final CuisineRepository cuisines;

	RestaurantProfileEditor(CuisineRepository cuisines) {
		this.cuisines = cuisines;
	}

	/** Validated, normalized slug from the input, or {@code null} if the input has none. */
	String requestedSlug(RestaurantInput in, List<FieldError> errors) {
		if (in.slug() == null) {
			return null;
		}
		String slug = in.slug().map(s -> s.strip().toLowerCase(Locale.ROOT)).orElse(null);
		if (slug == null || !Slugs.isValid(slug)) {
			errors.add(new FieldError("slug", "must be 3 to 80 lowercase letters, digits and single hyphens"));
			return null;
		}
		return slug;
	}

	/** Validates the input; throws {@code 400} with all field errors, otherwise applies it. */
	void apply(Restaurant r, RestaurantInput in, boolean creating, List<FieldError> errors) {
		List<Consumer<Restaurant>> changes = new ArrayList<>();

		if (in.name() != null || creating) {
			String name = in.name() == null ? null : in.name().map(String::strip).orElse(null);
			if (name == null || length(name) < 2 || length(name) > 120) {
				errors.add(new FieldError("name", "must be 2 to 120 characters"));
			}
			else {
				changes.add(x -> x.setName(name));
			}
		}
		optionalText(in.description(), "description", 2000, errors, changes, Restaurant::setDescription);
		if (in.phone() != null) {
			String phone = blankToNull(in.phone());
			if (phone != null && !phone.matches(AuthDtos.PHONE_REGEX)) {
				errors.add(new FieldError("phone", "must be 8 to 20 digits, optionally starting with +"));
			}
			else {
				changes.add(x -> x.setPhone(phone));
			}
		}
		if (in.website() != null) {
			String website = blankToNull(in.website());
			if (website != null && !isWebUrl(website)) {
				errors.add(new FieldError("website", "must be an http or https URL of at most 200 characters"));
			}
			else {
				changes.add(x -> x.setWebsite(website));
			}
		}
		if (in.priceLevel() != null) {
			Integer level = in.priceLevel().orElse(null);
			if (level != null && (level < 1 || level > 4)) {
				errors.add(new FieldError("priceLevel", "must be from 1 to 4"));
			}
			else {
				changes.add(x -> x.setPriceLevel(level));
			}
		}
		if (in.timeZone() != null) {
			String zone = in.timeZone().map(String::strip).orElse(null);
			if (!TimeZones.isRegionId(zone)) {
				errors.add(new FieldError("timeZone", "must be an IANA region time zone such as Asia/Phnom_Penh"));
			}
			else {
				changes.add(x -> x.setTimeZone(zone));
			}
		}
		if (in.address() != null) {
			address(in.address(), errors, changes);
		}
		if (in.cuisineIds() != null) {
			cuisines(in.cuisineIds().orElse(List.of()), errors, changes);
		}

		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		changes.forEach(c -> c.accept(r));
	}

	private void address(Optional<AddressInput> input, List<FieldError> errors, List<Consumer<Restaurant>> changes) {
		if (input.isEmpty()) {
			changes.add(x -> x.setAddress(null, null, null, null, null));
			return;
		}
		AddressInput a = input.get();
		int before = errors.size();
		String line = a.line() == null ? null : a.line().strip();
		if (line == null || length(line) < 1 || length(line) > 200) {
			errors.add(new FieldError("address.line", "must be 1 to 200 characters"));
		}
		String locality = a.locality() == null || a.locality().isBlank() ? null : a.locality().strip();
		if (locality != null && length(locality) > 100) {
			errors.add(new FieldError("address.locality", "must be at most 100 characters"));
		}
		if (a.province() == null || Province.fromCode(a.province()).isEmpty()) {
			errors.add(new FieldError("address.province", "must be a province code from KH-1 to KH-25"));
		}
		BigDecimal lat = a.latitude();
		BigDecimal lng = a.longitude();
		if ((lat == null) != (lng == null)) {
			errors.add(new FieldError("address.latitude", "latitude and longitude must be given together"));
		}
		if (lat != null && !inRange(lat, 90)) {
			errors.add(new FieldError("address.latitude", "must be from -90 to 90 with at most 6 decimals"));
		}
		if (lng != null && !inRange(lng, 180)) {
			errors.add(new FieldError("address.longitude", "must be from -180 to 180 with at most 6 decimals"));
		}
		if (errors.size() == before) {
			changes.add(x -> x.setAddress(line, locality, a.province(), lat, lng));
		}
	}

	private void cuisines(List<UUID> ids, List<FieldError> errors, List<Consumer<Restaurant>> changes) {
		Set<UUID> unique = new HashSet<>();
		for (UUID id : ids) {
			if (id == null || !unique.add(id)) {
				errors.add(new FieldError("cuisineIds", "must not contain empty or duplicate ids"));
				return;
			}
		}
		if (ids.size() > MAX_CUISINES) {
			errors.add(new FieldError("cuisineIds", "must contain at most " + MAX_CUISINES + " cuisines"));
			return;
		}
		List<Cuisine> found = cuisines.findAllById(unique);
		if (found.size() != unique.size()) {
			errors.add(new FieldError("cuisineIds", "contains an unknown cuisine"));
			return;
		}
		changes.add(x -> x.setCuisines(new HashSet<>(found)));
	}

	private static void optionalText(Optional<String> value, String field, int max, List<FieldError> errors,
			List<Consumer<Restaurant>> changes, java.util.function.BiConsumer<Restaurant, String> setter) {
		if (value == null) {
			return;
		}
		String text = blankToNull(value);
		if (text != null && length(text) > max) {
			errors.add(new FieldError(field, "must be at most " + max + " characters"));
		}
		else {
			changes.add(x -> setter.accept(x, text));
		}
	}

	private static boolean isWebUrl(String value) {
		if (value.length() > 200) {
			return false;
		}
		try {
			URI uri = new URI(value);
			String scheme = uri.getScheme();
			return uri.isAbsolute() && uri.getHost() != null
					&& ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme));
		}
		catch (URISyntaxException ex) {
			return false;
		}
	}

	private static boolean inRange(BigDecimal value, int limit) {
		return value.abs().compareTo(BigDecimal.valueOf(limit)) <= 0 && Math.max(value.scale(), 0) <= 6;
	}

	static String blankToNull(Optional<String> value) {
		return value.map(String::strip).filter(s -> !s.isEmpty()).orElse(null);
	}

	private static int length(String s) {
		return s.codePointCount(0, s.length());
	}
}
