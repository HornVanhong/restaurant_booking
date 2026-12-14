package com.restaurantbooking.api.menu;

import com.restaurantbooking.api.common.web.ApiDoc;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.menu.MenuService.ItemInput;
import com.restaurantbooking.api.menu.MenuService.ItemView;
import com.restaurantbooking.api.menu.MenuService.OwnerMenu;
import com.restaurantbooking.api.menu.MenuService.PublicMenu;
import com.restaurantbooking.api.menu.MenuService.SectionInput;
import com.restaurantbooking.api.menu.MenuService.SectionView;

/** Owner menu endpoints (SPEC-002 §3.1) and the public menu (§3.3). */
@RestController
public class MenuController {

	private static final String OWNER = "/api/v1/owner/restaurants/{restaurantId}/menu";

	private final MenuService menus;

	public MenuController(MenuService menus) {
		this.menus = menus;
	}

	public record IdsInput(List<UUID> ids) {
	}

	@ApiDoc("Menu of a published restaurant")
	@GetMapping("/api/v1/restaurants/{slug}/menu")
	PublicMenu publicMenu(@PathVariable String slug) {
		return menus.publicMenu(slug);
	}

	@ApiDoc("Read the menu, hidden entries included")
	@GetMapping(OWNER)
	OwnerMenu menu(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId) {
		return menus.ownerMenu(Actor.of(jwt), restaurantId);
	}

	@ApiDoc(value = "Add a menu section", success = 201, errors = 409)
	@PostMapping(OWNER + "/sections")
	ResponseEntity<SectionView> createSection(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId,
			@RequestBody SectionInput body) {
		return ResponseEntity.status(HttpStatus.CREATED).body(menus.createSection(Actor.of(jwt), restaurantId, body));
	}

	@ApiDoc("Reorder menu sections")
	@PutMapping(OWNER + "/sections/order")
	OwnerMenu reorderSections(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId,
			@RequestBody IdsInput body) {
		return menus.reorderSections(Actor.of(jwt), restaurantId, body.ids());
	}

	@ApiDoc("Change a menu section")
	@PatchMapping(OWNER + "/sections/{sectionId}")
	SectionView updateSection(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId,
			@PathVariable UUID sectionId, @RequestBody SectionInput body) {
		return menus.updateSection(Actor.of(jwt), restaurantId, sectionId, body);
	}

	@ApiDoc("Delete a menu section and its dishes")
	@DeleteMapping(OWNER + "/sections/{sectionId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteSection(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId, @PathVariable UUID sectionId) {
		menus.deleteSection(Actor.of(jwt), restaurantId, sectionId);
	}

	@ApiDoc(value = "Add a dish", success = 201, errors = 409)
	@PostMapping(OWNER + "/sections/{sectionId}/items")
	ResponseEntity<ItemView> createItem(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId,
			@PathVariable UUID sectionId, @RequestBody ItemInput body) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(menus.createItem(Actor.of(jwt), restaurantId, sectionId, body));
	}

	@ApiDoc("Reorder the dishes of a section")
	@PutMapping(OWNER + "/sections/{sectionId}/items/order")
	SectionView reorderItems(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId,
			@PathVariable UUID sectionId, @RequestBody IdsInput body) {
		return menus.reorderItems(Actor.of(jwt), restaurantId, sectionId, body.ids());
	}

	@ApiDoc("Change a dish")
	@PatchMapping(OWNER + "/items/{itemId}")
	ItemView updateItem(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId, @PathVariable UUID itemId,
			@RequestBody ItemInput body) {
		return menus.updateItem(Actor.of(jwt), restaurantId, itemId, body);
	}

	@ApiDoc("Delete a dish")
	@DeleteMapping(OWNER + "/items/{itemId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deleteItem(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID restaurantId, @PathVariable UUID itemId) {
		menus.deleteItem(Actor.of(jwt), restaurantId, itemId);
	}
}
