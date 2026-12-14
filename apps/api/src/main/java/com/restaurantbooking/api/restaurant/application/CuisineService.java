package com.restaurantbooking.api.restaurant.application;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.CuisineView;
import com.restaurantbooking.api.restaurant.domain.Cuisine;
import com.restaurantbooking.api.restaurant.domain.Slugs;
import com.restaurantbooking.api.restaurant.infrastructure.CuisineRepository;
import com.restaurantbooking.api.restaurant.infrastructure.RestaurantRepository;

/** Administrator-managed cuisine categories (FR-022). */
@Service
public class CuisineService {

	private static final String TARGET = "CUISINE";
	private static final UUID NONE = new UUID(0, 0);

	private final CuisineRepository cuisines;
	private final RestaurantRepository restaurants;
	private final AuditLog audit;

	CuisineService(CuisineRepository cuisines, RestaurantRepository restaurants, AuditLog audit) {
		this.cuisines = cuisines;
		this.restaurants = restaurants;
		this.audit = audit;
	}

	public record CuisineInput(String nameEn, String nameKm) {
	}

	@Transactional(readOnly = true)
	public List<CuisineView> list() {
		return cuisines.findAllSorted().stream().map(CuisineView::of).toList();
	}

	@Transactional
	public CuisineView create(Actor actor, CuisineInput in) {
		String nameEn = name(in.nameEn(), "nameEn", true);
		String nameKm = name(in.nameKm(), "nameKm", true);
		checkUnique(nameEn, nameKm, NONE);
		String base = Slugs.from(nameEn, "cuisine");
		Cuisine cuisine = new Cuisine(Slugs.firstFree(base, cuisines.findSlugsStartingWith(base)), nameEn, nameKm);
		save(cuisine);
		audit.record(actor, AuditAction.CUISINE_CREATED, TARGET, cuisine.getId(), null, Map.of());
		return CuisineView.of(cuisine);
	}

	@Transactional
	public CuisineView update(Actor actor, UUID id, CuisineInput in) {
		Cuisine cuisine = cuisines.findById(id).orElseThrow(ApiException::notFound);
		String nameEn = in.nameEn() == null ? cuisine.getNameEn() : name(in.nameEn(), "nameEn", false);
		String nameKm = in.nameKm() == null ? cuisine.getNameKm() : name(in.nameKm(), "nameKm", false);
		checkUnique(nameEn, nameKm, id);
		cuisine.rename(nameEn, nameKm);
		save(cuisine);
		List<String> fields = new ArrayList<>();
		if (in.nameEn() != null) {
			fields.add("nameEn");
		}
		if (in.nameKm() != null) {
			fields.add("nameKm");
		}
		audit.record(actor, AuditAction.CUISINE_UPDATED, TARGET, id, null, Map.of("fields", fields));
		return CuisineView.of(cuisine);
	}

	@Transactional
	public void delete(Actor actor, UUID id) {
		Cuisine cuisine = cuisines.findById(id).orElseThrow(ApiException::notFound);
		if (restaurants.usesCuisine(id)) {
			throw new ApiException(ErrorCode.CUISINE_IN_USE, "This cuisine is assigned to at least one restaurant.");
		}
		cuisines.delete(cuisine);
		cuisines.flush();
		audit.record(actor, AuditAction.CUISINE_DELETED, TARGET, id, null, Map.of());
	}

	private void checkUnique(String nameEn, String nameKm, UUID exceptId) {
		if (cuisines.nameEnTaken(nameEn, exceptId) || cuisines.nameKmTaken(nameKm, exceptId)) {
			throw nameTaken();
		}
	}

	private void save(Cuisine cuisine) {
		try {
			cuisines.saveAndFlush(cuisine);
		}
		catch (DataIntegrityViolationException ex) {
			throw nameTaken(); // a concurrent request created the same name
		}
	}

	private static String name(String value, String field, boolean required) {
		String name = value == null ? null : value.strip();
		if (name == null && !required) {
			return null;
		}
		if (name == null || name.isEmpty() || name.codePointCount(0, name.length()) > 60) {
			throw ApiException.validation(List.of(new FieldError(field, "must be 1 to 60 characters")));
		}
		return name;
	}

	private static ApiException nameTaken() {
		return new ApiException(ErrorCode.CUISINE_NAME_TAKEN, "A cuisine with this name already exists.");
	}
}
