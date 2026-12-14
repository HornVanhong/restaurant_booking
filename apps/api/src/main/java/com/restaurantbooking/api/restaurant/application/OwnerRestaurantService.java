package com.restaurantbooking.api.restaurant.application;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.identity.application.ActiveAccount;
import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OwnerRestaurantSummary;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OwnerRestaurantView;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.RestaurantMembership;
import com.restaurantbooking.api.restaurant.domain.Slugs;
import com.restaurantbooking.api.restaurant.infrastructure.RestaurantMembershipRepository;
import com.restaurantbooking.api.restaurant.infrastructure.RestaurantRepository;

/** Owner side of FR-007 and FR-020: create, edit, list and submit restaurants. */
@Service
public class OwnerRestaurantService {

	static final String TARGET = "RESTAURANT";

	private final RestaurantRepository restaurants;
	private final RestaurantMembershipRepository memberships;
	private final RestaurantAccess access;
	private final RestaurantProfileEditor editor;
	private final RestaurantReads reads;
	private final AuditLog audit;
	private final Clock clock;

	private final ActiveAccount account;

	OwnerRestaurantService(RestaurantRepository restaurants, RestaurantMembershipRepository memberships,
			RestaurantAccess access, RestaurantProfileEditor editor, RestaurantReads reads, AuditLog audit, Clock clock, ActiveAccount account) {
		this.account = account;
		this.restaurants = restaurants;
		this.memberships = memberships;
		this.access = access;
		this.editor = editor;
		this.reads = reads;
		this.audit = audit;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public List<OwnerRestaurantSummary> list(Actor actor) {
		return restaurants.findAllOwnedBy(actor.userId()).stream().map(OwnerRestaurantSummary::of).toList();
	}

	@Transactional
	public OwnerRestaurantView create(Actor actor, RestaurantInput in) {
		account.lock(actor.userId());
		Instant now = clock.instant();
		List<FieldError> errors = new ArrayList<>();
		String requestedSlug = editor.requestedSlug(in, errors);
		Restaurant restaurant = new Restaurant("pending", "pending", now);
		editor.apply(restaurant, in, true, errors);

		String slug = requestedSlug;
		if (slug == null) {
			String base = Slugs.from(restaurant.getName(), "restaurant");
			slug = Slugs.firstFree(base, restaurants.findSlugsStartingWith(base));
		}
		else if (restaurants.slugTakenByOther(slug, restaurant.getId())) {
			throw slugTaken();
		}
		restaurant.setSlug(slug);
		saveAndFlush(restaurant);
		memberships.save(new RestaurantMembership(actor.userId(), restaurant.getId(), now));
		audit.record(actor, AuditAction.RESTAURANT_CREATED, TARGET, restaurant.getId(), restaurant.getId(), Map.of());
		return OwnerRestaurantView.of(restaurant, null);
	}

	@Transactional(readOnly = true)
	public OwnerRestaurantView get(Actor actor, UUID id) {
		Restaurant restaurant = access.requireOwned(id, actor);
		return OwnerRestaurantView.of(restaurant, reads.cover(id));
	}

	@Transactional
	public OwnerRestaurantView update(Actor actor, UUID id, RestaurantInput in) {
		Restaurant restaurant = access.requireOwned(id, actor);
		String zoneBefore = restaurant.getTimeZone();
		List<FieldError> errors = new ArrayList<>();
		String slug = editor.requestedSlug(in, errors);
		editor.apply(restaurant, in, false, errors);
		if (!restaurant.getTimeZone().equals(zoneBefore) && restaurants.hasUpcomingReservations(id, clock.instant())) {
			// SPEC-003 §2.9: upcoming reservations were booked against the current zone.
			throw new ApiException(ErrorCode.TIME_ZONE_LOCKED,
					"The time zone cannot change while the restaurant has upcoming confirmed reservations.");
		}
		if (slug != null) {
			if (restaurants.slugTakenByOther(slug, id)) {
				throw slugTaken();
			}
			restaurant.setSlug(slug);
		}
		restaurant.touch(clock.instant());
		saveAndFlush(restaurant);
		audit.record(actor, AuditAction.RESTAURANT_UPDATED, TARGET, id, id, Map.of("fields", in.providedFields()));
		return OwnerRestaurantView.of(restaurant, reads.cover(id));
	}

	@Transactional
	public OwnerRestaurantView submit(Actor actor, UUID id) {
		Restaurant restaurant = access.requireOwnedForUpdate(id, actor);
		List<FieldError> missing = new ArrayList<>();
		if (restaurant.getPhone() == null) {
			missing.add(new FieldError("phone", "is required before submission"));
		}
		if (restaurant.getAddressLine() == null) {
			missing.add(new FieldError("address.line", "is required before submission"));
		}
		if (restaurant.getProvince() == null) {
			missing.add(new FieldError("address.province", "is required before submission"));
		}
		if (restaurant.getCuisinesSorted().isEmpty()) {
			missing.add(new FieldError("cuisineIds", "at least one cuisine is required before submission"));
		}
		if (restaurant.getWeeklyHours().isEmpty()) {
			missing.add(new FieldError("hours", "at least one weekly opening interval is required before submission"));
		}
		// Check the transition first: an APPROVED restaurant is never "incomplete", it simply cannot be submitted.
		restaurant.submit(clock.instant());
		if (!missing.isEmpty()) {
			throw ApiException.withErrors(ErrorCode.PROFILE_INCOMPLETE,
					"The restaurant profile is incomplete and cannot be submitted for review.", missing);
		}
		audit.record(actor, AuditAction.RESTAURANT_SUBMITTED, TARGET, id, id, Map.of());
		return OwnerRestaurantView.of(restaurant, reads.cover(id));
	}

	private void saveAndFlush(Restaurant restaurant) {
		try {
			restaurants.saveAndFlush(restaurant);
		}
		catch (DataIntegrityViolationException ex) {
			// Only the slug index can conflict here (a concurrent request took the same slug).
			throw slugTaken();
		}
	}

	private static ApiException slugTaken() {
		return new ApiException(ErrorCode.SLUG_TAKEN, "This slug is already used by another restaurant.");
	}
}
