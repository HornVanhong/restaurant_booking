package com.restaurantbooking.api.booking.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.net.URI;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.booking.application.BookingSettingsService;
import com.restaurantbooking.api.booking.application.BookingSettingsService.SettingsInput;
import com.restaurantbooking.api.booking.application.BookingViews.BookingSettingsView;
import com.restaurantbooking.api.booking.application.BookingViews.TableView;
import com.restaurantbooking.api.booking.application.TableService;
import com.restaurantbooking.api.booking.application.TableService.TableCreate;
import com.restaurantbooking.api.booking.application.TableService.TablePatch;
import com.restaurantbooking.api.common.web.Actor;

/** Owner booking settings and tables (SPEC-003 §3.1). Tenant checks happen in the services (FR-006). */
@RestController
@RequestMapping("/api/v1/owner/restaurants/{id}")
public class OwnerBookingController {

	private final BookingSettingsService settings;
	private final TableService tables;

	public OwnerBookingController(BookingSettingsService settings, TableService tables) {
		this.settings = settings;
		this.tables = tables;
	}

	@ApiDoc("Read the booking rules")
	@GetMapping("/booking-settings")
	BookingSettingsView settings(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return settings.get(Actor.of(jwt), id);
	}

	@ApiDoc("Replace the booking rules")
	@PutMapping("/booking-settings")
	BookingSettingsView replaceSettings(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@RequestBody SettingsInput body) {
		return settings.replace(Actor.of(jwt), id, body);
	}

	@ApiDoc("List tables")
	@GetMapping("/tables")
	List<TableView> tables(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return tables.list(Actor.of(jwt), id);
	}

	@ApiDoc(value = "Add a table", success = 201, errors = 409)
	@PostMapping("/tables")
	ResponseEntity<TableView> createTable(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@RequestBody TableCreate body) {
		TableView created = tables.create(Actor.of(jwt), id, body);
		return ResponseEntity.created(URI.create("/api/v1/owner/restaurants/" + id + "/tables/" + created.id()))
				.body(created);
	}

	@ApiDoc(value = "Change a table", errors = 409)
	@PatchMapping("/tables/{tableId}")
	TableView updateTable(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID tableId,
			@RequestBody TablePatch body) {
		return tables.update(Actor.of(jwt), id, tableId, body);
	}

	@ApiDoc(value = "Delete a table", errors = 409)
	@DeleteMapping("/tables/{tableId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteTable(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID tableId) {
		tables.delete(Actor.of(jwt), id, tableId);
	}
}
