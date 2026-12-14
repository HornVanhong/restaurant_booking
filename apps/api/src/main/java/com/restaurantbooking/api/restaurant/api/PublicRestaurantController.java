package com.restaurantbooking.api.restaurant.api;

import com.restaurantbooking.api.common.web.ApiDoc;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.common.web.QueryParams;
import com.restaurantbooking.api.restaurant.application.CuisineService;
import com.restaurantbooking.api.restaurant.application.PublicRestaurantQuery;
import com.restaurantbooking.api.restaurant.application.PublicRestaurantQuery.SearchCriteria;
import com.restaurantbooking.api.restaurant.application.PublicRestaurantQuery.Sort;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.CuisineView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.RestaurantDetail;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.RestaurantSummary;
import com.restaurantbooking.api.restaurant.domain.BookingSettings;
import com.restaurantbooking.api.restaurant.domain.Province;
import com.restaurantbooking.api.restaurant.domain.Slugs;

import jakarta.servlet.http.HttpServletRequest;

/** Public discovery (FR-003, FR-004, FR-005). No authentication; only APPROVED restaurants are returned. */
@RestController
@RequestMapping("/api/v1")
public class PublicRestaurantController {

	private static final Set<String> SEARCH_PARAMS = Set.of("q", "cuisine", "province", "priceLevel", "partySize", "sort",
			"page", "size");
	private static final Pattern PRICE_LEVELS = Pattern.compile("^[1-4](,[1-4])*$");

	private final PublicRestaurantQuery query;
	private final CuisineService cuisines;

	public PublicRestaurantController(PublicRestaurantQuery query, CuisineService cuisines) {
		this.query = query;
		this.cuisines = cuisines;
	}

	@ApiDoc(value = "Search published restaurants", query = { "q", "cuisine", "province", "priceLevel", "partySize", "sort", "page", "size" })
	@GetMapping("/restaurants")
	PageResponse<RestaurantSummary> search(HttpServletRequest request) {
		QueryParams params = new QueryParams(request.getParameterMap(), SEARCH_PARAMS);
		String q = params.string("q", 1, 100);
		String cuisine = params.string("cuisine");
		if (cuisine != null && !Slugs.FORMAT.matcher(cuisine).matches()) {
			params.error("cuisine", "must be a cuisine slug");
			cuisine = null;
		}
		String province = params.string("province");
		if (province != null && Province.fromCode(province).isEmpty()) {
			params.error("province", "must be a province code from KH-1 to KH-25");
			province = null;
		}
		List<Integer> levels = new ArrayList<>();
		String priceLevel = params.string("priceLevel");
		if (priceLevel != null) {
			if (PRICE_LEVELS.matcher(priceLevel).matches()) {
				for (String level : priceLevel.split(",")) {
					levels.add(Integer.parseInt(level));
				}
			}
			else {
				params.error("priceLevel", "must be one or more of 1, 2, 3, 4 separated by commas");
			}
		}
		Integer partySize = null;
		if (params.string("partySize") != null) {
			partySize = params.integer("partySize", 0, 1, BookingSettings.MAX_PARTY_SIZE);
		}
		Sort sort = Sort.name;
		String sortText = params.string("sort");
		if (sortText != null) {
			try {
				sort = Sort.valueOf(sortText);
			}
			catch (IllegalArgumentException ex) {
				params.error("sort", "must be name or newest");
			}
		}
		int page = params.page();
		int size = params.size();
		params.validate();
		return query.search(new SearchCriteria(q, cuisine, province, levels, partySize, sort, page, size));
	}

	@ApiDoc("Read a published restaurant")
	@GetMapping("/restaurants/{slug}")
	RestaurantDetail detail(@PathVariable String slug) {
		return query.detail(slug);
	}

	@ApiDoc("List cuisines for filtering")
	@GetMapping("/cuisines")
	List<CuisineView> cuisines() {
		return cuisines.list();
	}
}
