package com.restaurantbooking.api.admin;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.media.ImageService;
import com.restaurantbooking.api.media.ImageService.ImageView;
import com.restaurantbooking.api.menu.MenuService;
import com.restaurantbooking.api.menu.MenuService.OwnerMenu;
import com.restaurantbooking.api.restaurant.application.OpeningHoursService;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.ExceptionView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OpeningHoursView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.WeeklyIntervalView;

/** What a reviewer needs to see before approving a listing (SPEC-006 §2.5). Read-only. */
@RestController
class AdminRestaurantContentController {

	private final OpeningHoursService hours;
	private final ImageService images;
	private final MenuService menus;

	AdminRestaurantContentController(OpeningHoursService hours, ImageService images, MenuService menus) {
		this.hours = hours;
		this.images = images;
		this.menus = menus;
	}

	record Content(List<ImageView> images, List<WeeklyIntervalView> weeklyHours, List<ExceptionView> exceptions,
			OwnerMenu menu) {
	}

	@ApiDoc("Photos, hours and menu of a restaurant under review")
	@GetMapping("/api/v1/admin/restaurants/{id}/content")
	Content content(@PathVariable UUID id) {
		OpeningHoursView opening = hours.forReview(id); // 404 for an unknown restaurant
		return new Content(images.forReview(id), opening.weekly(), opening.exceptions(), menus.forReview(id));
	}
}
