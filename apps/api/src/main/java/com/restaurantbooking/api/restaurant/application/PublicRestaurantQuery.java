package com.restaurantbooking.api.restaurant.application;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.AddressView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.BookingInfoView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.CuisineView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.ExceptionView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.ImageRef;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.OpeningHoursView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.ProvinceView;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.PublicImage;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.RestaurantDetail;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.RestaurantSummary;
import com.restaurantbooking.api.restaurant.application.RestaurantViews.WeeklyIntervalView;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;
import com.restaurantbooking.api.restaurant.infrastructure.OpeningExceptionRepository;
import com.restaurantbooking.api.restaurant.infrastructure.RestaurantRepository;

/** Public discovery, search and detail (FR-003, FR-004, FR-005, D-013). Only APPROVED restaurants are visible. */
@Service
public class PublicRestaurantQuery {

	/** Days of upcoming exceptions shown publicly (D-002 booking horizon). */
	static final int PUBLIC_EXCEPTION_DAYS = 60;

	public enum Sort {
		name, newest
	}

	public record SearchCriteria(String q, String cuisine, String province, List<Integer> priceLevels,
			Integer partySize, Sort sort, int page, int size) {
	}

	private final NamedParameterJdbcTemplate jdbc;
	private final RestaurantReads reads;
	private final RestaurantRepository restaurants;
	private final OpeningExceptionRepository exceptions;
	private final Clock clock;

	PublicRestaurantQuery(NamedParameterJdbcTemplate jdbc, RestaurantReads reads, RestaurantRepository restaurants,
			OpeningExceptionRepository exceptions, Clock clock) {
		this.jdbc = jdbc;
		this.reads = reads;
		this.restaurants = restaurants;
		this.exceptions = exceptions;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public PageResponse<RestaurantSummary> search(SearchCriteria c) {
		StringBuilder where = new StringBuilder(" WHERE r.status = 'APPROVED'");
		MapSqlParameterSource params = new MapSqlParameterSource().addValue("limit", c.size())
				.addValue("offset", (long) c.page() * c.size());
		if (c.q() != null) {
			where.append(" AND (lower(r.name) LIKE '%' || lower(:q) || '%' ESCAPE '\\'"
					+ " OR lower(r.description) LIKE '%' || lower(:q) || '%' ESCAPE '\\')");
			params.addValue("q", escapeLike(c.q()));
		}
		if (c.cuisine() != null) {
			where.append(" AND EXISTS (SELECT 1 FROM restaurant_cuisines rc JOIN cuisines cu ON cu.id = rc.cuisine_id"
					+ " WHERE rc.restaurant_id = r.id AND cu.slug = :cuisine)");
			params.addValue("cuisine", c.cuisine());
		}
		if (c.province() != null) {
			where.append(" AND r.province = :province");
			params.addValue("province", c.province());
		}
		if (c.priceLevels() != null && !c.priceLevels().isEmpty()) {
			where.append(" AND r.price_level IN (:levels)");
			params.addValue("levels", c.priceLevels());
		}
		if (c.partySize() != null) {
			// SPEC-003 §2.10: within the restaurant's party limits and seatable at one active table (D-001, D-013).
			where.append(" AND :party BETWEEN r.party_size_min AND r.party_size_max AND EXISTS (SELECT 1 FROM "
					+ "dining_tables t WHERE t.restaurant_id = r.id AND t.active AND t.min_capacity <= :party "
					+ "AND t.capacity >= :party)");
			params.addValue("party", c.partySize());
		}
		String order = c.sort() == Sort.newest ? " ORDER BY r.approved_at DESC, r.id" : " ORDER BY lower(r.name), r.id";
		Long total = jdbc.queryForObject("SELECT count(*) FROM restaurants r" + where, params, Long.class);
		record Row(UUID id, String slug, String name, Integer priceLevel, String province, String locality) {
		}
		List<Row> rows = jdbc.query("SELECT r.id, r.slug, r.name, r.price_level, r.province, r.locality "
				+ "FROM restaurants r" + where + order + " LIMIT :limit OFFSET :offset", params,
				(rs, n) -> new Row(rs.getObject("id", UUID.class), rs.getString("slug"), rs.getString("name"),
						(Integer) rs.getObject("price_level", Integer.class), rs.getString("province"),
						rs.getString("locality")));
		List<UUID> ids = rows.stream().map(Row::id).toList();
		var cuisines = reads.cuisines(ids);
		var covers = reads.covers(ids);
		List<RestaurantSummary> items = rows.stream()
				.map(r -> new RestaurantSummary(r.id(), r.slug(), r.name(), r.priceLevel(), ProvinceView.of(r.province()),
						r.locality(), cuisines.getOrDefault(r.id(), List.of()), covers.get(r.id())))
				.toList();
		return PageResponse.of(items, c.page(), c.size(), total == null ? 0 : total);
	}

	@Transactional(readOnly = true)
	public RestaurantDetail detail(String slug) {
		Restaurant r = findPublic(slug);
		List<CuisineView> cuisines = r.getCuisinesSorted().stream().map(CuisineView::of).toList();
		List<PublicImage> images = jdbc.query("SELECT storage_key, alt_text, is_cover FROM restaurant_images "
				+ "WHERE restaurant_id = :id ORDER BY position, created_at, id", new MapSqlParameterSource("id", r.getId()),
				(rs, n) -> new PublicImage(RestaurantViews.MEDIA_PATH + rs.getString("storage_key"),
						rs.getString("alt_text"), rs.getBoolean("is_cover")));
		ImageRef cover = images.stream().filter(PublicImage::cover).findFirst()
				.map(i -> new ImageRef(i.url(), i.altText())).orElse(null);
		LocalDate today = LocalDate.ofInstant(clock.instant(), ZoneId.of(r.getTimeZone()));
		List<ExceptionView> upcoming = exceptions.findBetween(r.getId(), today, today.plusDays(PUBLIC_EXCEPTION_DAYS))
				.stream().map(ExceptionView::of).toList();
		OpeningHoursView hours = new OpeningHoursView(r.getWeeklyHours().stream().map(WeeklyIntervalView::of).toList(),
				upcoming);
		Boolean bookable = jdbc.queryForObject(
				"SELECT EXISTS (SELECT 1 FROM dining_tables WHERE restaurant_id = :id AND active)",
				new MapSqlParameterSource("id", r.getId()), Boolean.class);
		return new RestaurantDetail(r.getId(), r.getSlug(), r.getName(), r.getPriceLevel(), ProvinceView.of(r.getProvince()),
				r.getLocality(), cuisines, cover, r.getDescription(), r.getPhone(), r.getWebsite(), r.getTimeZone(),
				AddressView.of(r), images, hours, BookingInfoView.of(r.getBookingSettings(), Boolean.TRUE.equals(bookable)));
	}

	/** The approved restaurant with this slug; any other status is indistinguishable from an unknown slug. */
	@Transactional(readOnly = true)
	public Restaurant findPublic(String slug) {
		return restaurants.findBySlugAndStatus(slug.toLowerCase(Locale.ROOT), RestaurantStatus.APPROVED)
				.orElseThrow(ApiException::notFound);
	}

	/** Escapes LIKE wildcards so user text is matched literally (escape character {@code \}). */
	static String escapeLike(String text) {
		return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
	}
}
