package com.restaurantbooking.api.booking.application;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.booking.application.BookingViews.TableView;
import com.restaurantbooking.api.booking.infrastructure.DiningTableRepository;
import com.restaurantbooking.api.booking.infrastructure.DiningTableRepository.TableRow;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.RestaurantAccess;
import com.restaurantbooking.api.restaurant.domain.BookingSettings;

/** Dining-table inventory (FR-009, SPEC-003 §2.3). Deactivation keeps every reservation intact. */
@Service
public class TableService {

	public static final int MAX_TABLES = 200;
	static final String TARGET = "TABLE";

	private final RestaurantAccess access;
	private final DiningTableRepository tables;
	private final AuditLog audit;
	private final Clock clock;

	TableService(RestaurantAccess access, DiningTableRepository tables, AuditLog audit, Clock clock) {
		this.access = access;
		this.tables = tables;
		this.audit = audit;
		this.clock = clock;
	}

	public record TableCreate(String label, Integer minCapacity, Integer capacity, String area) {
	}

	/** PATCH body: {@code null} accessor = absent (unchanged); setters run only for present properties (BUG-002). */
	public static final class TablePatch {

		private Optional<String> label;
		private Optional<Integer> minCapacity;
		private Optional<Integer> capacity;
		private Optional<String> area;
		private Optional<Boolean> active;

		public void setLabel(String v) {
			label = Optional.ofNullable(v);
		}

		public void setMinCapacity(Integer v) {
			minCapacity = Optional.ofNullable(v);
		}

		public void setCapacity(Integer v) {
			capacity = Optional.ofNullable(v);
		}

		public void setArea(String v) {
			area = Optional.ofNullable(v);
		}

		public void setActive(Boolean v) {
			active = Optional.ofNullable(v);
		}

		List<String> fields() {
			List<String> f = new ArrayList<>();
			if (label != null) f.add("label");
			if (minCapacity != null) f.add("minCapacity");
			if (capacity != null) f.add("capacity");
			if (area != null) f.add("area");
			if (active != null) f.add("active");
			return f;
		}
	}

	@Transactional(readOnly = true)
	public List<TableView> list(Actor actor, UUID restaurantId) {
		access.requireOwned(restaurantId, actor);
		return tables.list(restaurantId).stream().map(TableView::of).toList();
	}

	@Transactional
	public TableView create(Actor actor, UUID restaurantId, TableCreate in) {
		access.requireOwnedForUpdate(restaurantId, actor); // serialises the table-count check
		if (in == null) {
			throw ApiException.validation(List.of(new FieldError("label", "is required")));
		}
		List<FieldError> errors = new ArrayList<>();
		String label = label(in.label(), errors);
		int min = in.minCapacity() == null ? 1 : in.minCapacity();
		Integer capacity = in.capacity();
		if (capacity == null) {
			errors.add(new FieldError("capacity", "is required"));
		}
		validateCapacities(min, capacity == null ? min : capacity, errors);
		String area = area(in.area(), errors);
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		if (tables.count(restaurantId) >= MAX_TABLES) {
			throw new ApiException(ErrorCode.TABLE_LIMIT_REACHED,
					"A restaurant can have at most " + MAX_TABLES + " tables.");
		}
		if (tables.labelTaken(restaurantId, label, null)) {
			throw labelTaken();
		}
		Instant now = clock.instant();
		TableRow row = new TableRow(UUID.randomUUID(), restaurantId, label, min, capacity, area, true, now, now);
		save(() -> tables.insert(row));
		audit.record(actor, AuditAction.TABLE_CREATED, TARGET, row.id(), restaurantId, Map.of());
		return TableView.of(row);
	}

	@Transactional
	public TableView update(Actor actor, UUID restaurantId, UUID tableId, TablePatch in) {
		access.requireOwned(restaurantId, actor);
		TableRow current = tables.find(restaurantId, tableId).orElseThrow(ApiException::notFound);
		if (in == null) {
			return TableView.of(current);
		}
		List<FieldError> errors = new ArrayList<>();
		String label = in.label == null ? current.label() : label(in.label.orElse(null), errors);
		int min = current.minCapacity();
		if (in.minCapacity != null) {
			min = in.minCapacity.orElse(1);
		}
		int capacity = current.capacity();
		if (in.capacity != null) {
			if (in.capacity.isEmpty()) {
				errors.add(new FieldError("capacity", "must not be null"));
			}
			else {
				capacity = in.capacity.get();
			}
		}
		validateCapacities(min, capacity, errors);
		String area = in.area == null ? current.area() : area(in.area.orElse(null), errors);
		boolean active = current.active();
		if (in.active != null) {
			if (in.active.isEmpty()) {
				errors.add(new FieldError("active", "must not be null"));
			}
			else {
				active = in.active.get();
			}
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		if (in.label != null && tables.labelTaken(restaurantId, label, tableId)) {
			throw labelTaken();
		}
		TableRow row = new TableRow(tableId, restaurantId, label, min, capacity, area, active, current.createdAt(),
				clock.instant());
		save(() -> tables.update(row));
		audit.record(actor, AuditAction.TABLE_UPDATED, TARGET, tableId, restaurantId, Map.of("fields", in.fields()));
		return TableView.of(row);
	}

	@Transactional
	public void delete(Actor actor, UUID restaurantId, UUID tableId) {
		access.requireOwned(restaurantId, actor);
		tables.find(restaurantId, tableId).orElseThrow(ApiException::notFound);
		if (tables.referenced(tableId)) {
			throw new ApiException(ErrorCode.TABLE_IN_USE,
					"This table has reservations and cannot be deleted. Deactivate it instead.");
		}
		try {
			tables.delete(restaurantId, tableId);
		}
		catch (DataIntegrityViolationException ex) { // a reservation was added concurrently
			throw new ApiException(ErrorCode.TABLE_IN_USE,
					"This table has reservations and cannot be deleted. Deactivate it instead.");
		}
		audit.record(actor, AuditAction.TABLE_DELETED, TARGET, tableId, restaurantId, Map.of());
	}

	private static String label(String value, List<FieldError> errors) {
		String label = value == null ? null : value.strip();
		if (label == null || label.isEmpty() || label.length() > 20) {
			errors.add(new FieldError("label", "must be 1 to 20 characters"));
		}
		return label;
	}

	private static String area(String value, List<FieldError> errors) {
		String area = value == null ? null : value.strip();
		if (area != null && area.isEmpty()) {
			return null;
		}
		if (area != null && area.length() > 50) {
			errors.add(new FieldError("area", "must be at most 50 characters"));
		}
		return area;
	}

	private static void validateCapacities(int min, int capacity, List<FieldError> errors) {
		int max = BookingSettings.MAX_PARTY_SIZE;
		if (capacity < 1 || capacity > max) {
			errors.add(new FieldError("capacity", "must be from 1 to " + max));
		}
		if (min < 1 || min > max) {
			errors.add(new FieldError("minCapacity", "must be from 1 to " + max));
		}
		else if (min > capacity) {
			errors.add(new FieldError("minCapacity", "must not be greater than capacity"));
		}
	}

	private static void save(Runnable write) {
		try {
			write.run();
		}
		catch (DataIntegrityViolationException ex) { // only the label index can conflict (concurrent create)
			throw labelTaken();
		}
	}

	private static ApiException labelTaken() {
		return new ApiException(ErrorCode.TABLE_LABEL_TAKEN, "Another table of this restaurant has this label.");
	}
}
