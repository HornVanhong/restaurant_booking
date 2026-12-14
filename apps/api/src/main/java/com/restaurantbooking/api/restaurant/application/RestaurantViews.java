package com.restaurantbooking.api.restaurant.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import com.restaurantbooking.api.restaurant.domain.BookingSettings;
import com.restaurantbooking.api.restaurant.domain.Cuisine;
import com.restaurantbooking.api.restaurant.domain.DailyInterval;
import com.restaurantbooking.api.restaurant.domain.LocalTimes;
import com.restaurantbooking.api.restaurant.domain.OpeningException;
import com.restaurantbooking.api.restaurant.domain.Province;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;
import com.restaurantbooking.api.restaurant.domain.WeeklyInterval;

/** Response shapes of SPEC-002 §3. Public shapes (§3.4) carry no status, reason, owner or version data. */
public final class RestaurantViews {

	public static final String MEDIA_PATH = "/api/v1/media/";

	private RestaurantViews() {
	}

	public record ProvinceView(String code, String name) {

		static ProvinceView of(String code) {
			return code == null ? null
					: Province.fromCode(code).map(p -> new ProvinceView(p.code(), p.englishName())).orElse(null);
		}
	}

	public record CuisineView(UUID id, String slug, String nameEn, String nameKm) {

		public static CuisineView of(Cuisine c) {
			return new CuisineView(c.getId(), c.getSlug(), c.getNameEn(), c.getNameKm());
		}
	}

	public record ImageRef(String url, String altText) {

		public static ImageRef of(String storageKey, String altText) {
			return new ImageRef(MEDIA_PATH + storageKey, altText);
		}
	}

	public record AddressView(String line, String locality, ProvinceView province, BigDecimal latitude,
			BigDecimal longitude) {

		static AddressView of(Restaurant r) {
			return new AddressView(r.getAddressLine(), r.getLocality(), ProvinceView.of(r.getProvince()),
					r.getLatitude(), r.getLongitude());
		}
	}

	public record WeeklyIntervalView(int day, String opens, String closes) {

		static WeeklyIntervalView of(WeeklyInterval w) {
			return new WeeklyIntervalView(w.day(), LocalTimes.format(w.opens()), LocalTimes.format(w.closes()));
		}
	}

	public record TimeRangeView(String opens, String closes) {

		static TimeRangeView of(DailyInterval d) {
			return new TimeRangeView(LocalTimes.format(d.opens()), LocalTimes.format(d.closes()));
		}
	}

	public record ExceptionView(LocalDate date, boolean closed, List<TimeRangeView> intervals, String note) {

		static ExceptionView of(OpeningException e) {
			return new ExceptionView(e.getDate(), e.isClosed(),
					e.getIntervals().stream().map(TimeRangeView::of).toList(), e.getNote());
		}
	}

	public record WeeklyHoursView(List<WeeklyIntervalView> weekly) {

		static WeeklyHoursView of(Restaurant r) {
			return new WeeklyHoursView(r.getWeeklyHours().stream().map(WeeklyIntervalView::of).toList());
		}
	}

	public record OpeningHoursView(List<WeeklyIntervalView> weekly, List<ExceptionView> exceptions) {
	}

	public record OwnerRestaurantView(UUID id, String slug, String name, String description, String phone,
			String website, Integer priceLevel, String timeZone, AddressView address, List<CuisineView> cuisines,
			ImageRef coverImage, RestaurantStatus status, String statusReason, Instant createdAt, Instant updatedAt) {

		static OwnerRestaurantView of(Restaurant r, ImageRef cover) {
			return new OwnerRestaurantView(r.getId(), r.getSlug(), r.getName(), r.getDescription(), r.getPhone(),
					r.getWebsite(), r.getPriceLevel(), r.getTimeZone(), AddressView.of(r),
					r.getCuisinesSorted().stream().map(CuisineView::of).toList(), cover, r.getStatus(),
					r.getStatusReason(), r.getCreatedAt(), r.getUpdatedAt());
		}
	}

	public record OwnerRestaurantSummary(UUID id, String slug, String name, RestaurantStatus status,
			String statusReason, Instant createdAt, Instant updatedAt) {

		static OwnerRestaurantSummary of(Restaurant r) {
			return new OwnerRestaurantSummary(r.getId(), r.getSlug(), r.getName(), r.getStatus(), r.getStatusReason(),
					r.getCreatedAt(), r.getUpdatedAt());
		}
	}

	public record OwnerView(UUID userId, String displayName, String email) {
	}

	public record AdminRestaurantSummary(UUID id, String slug, String name, RestaurantStatus status,
			ProvinceView province, Instant createdAt, Instant updatedAt, List<OwnerView> owners) {
	}

	public record AdminRestaurantView(OwnerRestaurantView restaurant, Instant approvedAt, List<OwnerView> owners) {
	}

	public record RestaurantSummary(UUID id, String slug, String name, Integer priceLevel, ProvinceView province,
			String locality, List<CuisineView> cuisines, ImageRef coverImage) {
	}

	public record PublicImage(String url, String altText, boolean cover) {
	}

	public record RestaurantDetail(UUID id, String slug, String name, Integer priceLevel, ProvinceView province,
			String locality, List<CuisineView> cuisines, ImageRef coverImage, String description, String phone,
			String website, String timeZone, AddressView address, List<PublicImage> images,
			OpeningHoursView openingHours, BookingInfoView booking) {
	}

	/** Public booking policy of a restaurant (SPEC-003 §3.4). {@code bookable}: it has an active table. */
	public record BookingInfoView(int partySizeMin, int partySizeMax, int horizonDays, int slotIntervalMinutes,
			int durationMinutes, int customerCancelCutoffMinutes, boolean bookable) {

		static BookingInfoView of(BookingSettings s, boolean bookable) {
			return new BookingInfoView(s.partySizeMin(), s.partySizeMax(), s.horizonDays(), s.slotIntervalMinutes(),
					s.durationMinutes(), s.customerCancelCutoffMinutes(), bookable);
		}
	}
}
