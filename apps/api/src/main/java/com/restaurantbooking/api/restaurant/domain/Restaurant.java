package com.restaurantbooking.api.restaurant.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/** A restaurant listing (SPEC-002 §2.3–2.5). Status changes go only through the transition methods. */
@Entity
@Table(name = "restaurants")
public class Restaurant {

	@Id
	private UUID id;

	@Column(nullable = false, length = 80)
	private String slug;

	@Column(nullable = false, length = 120)
	private String name;

	@Column(length = 2000)
	private String description;

	@Column(length = 20)
	private String phone;

	@Column(length = 200)
	private String website;

	@Column(name = "price_level")
	private Short priceLevel;

	@Column(name = "time_zone", nullable = false, length = 64)
	private String timeZone;

	@Column(name = "address_line", length = 200)
	private String addressLine;

	@Column(length = 100)
	private String locality;

	@Column(length = 5)
	private String province;

	@Column(precision = 8, scale = 6)
	private BigDecimal latitude;

	@Column(precision = 9, scale = 6)
	private BigDecimal longitude;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private RestaurantStatus status;

	@Column(name = "status_reason", length = 500)
	private String statusReason;

	@Column(name = "approved_at")
	private Instant approvedAt;

	@Embedded
	private BookingSettings bookingSettings = new BookingSettings();

	@Version
	private long version;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@ManyToMany
	@JoinTable(name = "restaurant_cuisines", joinColumns = @JoinColumn(name = "restaurant_id"),
			inverseJoinColumns = @JoinColumn(name = "cuisine_id"))
	private Set<Cuisine> cuisines = new HashSet<>();

	@ElementCollection
	@CollectionTable(name = "opening_hours", joinColumns = @JoinColumn(name = "restaurant_id"))
	private List<WeeklyInterval> weeklyHours = new ArrayList<>();

	protected Restaurant() {
	}

	public Restaurant(String slug, String name, Instant now) {
		this.id = UUID.randomUUID();
		this.slug = slug;
		this.name = name;
		this.timeZone = TimeZones.DEFAULT;
		this.status = RestaurantStatus.DRAFT;
		this.createdAt = now;
		this.updatedAt = now;
	}

	// --- status transitions (SPEC-002 §2.3) ---

	public void submit(Instant now) {
		require(status == RestaurantStatus.DRAFT || status == RestaurantStatus.REJECTED, "submitted");
		status = RestaurantStatus.PENDING_REVIEW;
		statusReason = null;
		updatedAt = now;
	}

	public void approve(Instant now) {
		require(status == RestaurantStatus.PENDING_REVIEW, "approved");
		status = RestaurantStatus.APPROVED;
		if (approvedAt == null) {
			approvedAt = now;
		}
		updatedAt = now;
	}

	public void reject(String reason, Instant now) {
		require(status == RestaurantStatus.PENDING_REVIEW, "rejected");
		status = RestaurantStatus.REJECTED;
		statusReason = reason;
		updatedAt = now;
	}

	public void suspend(String reason, Instant now) {
		require(status == RestaurantStatus.APPROVED, "suspended");
		status = RestaurantStatus.SUSPENDED;
		statusReason = reason;
		updatedAt = now;
	}

	public void reinstate(Instant now) {
		require(status == RestaurantStatus.SUSPENDED, "reinstated");
		status = RestaurantStatus.APPROVED;
		statusReason = null;
		updatedAt = now;
	}

	private void require(boolean allowed, String action) {
		if (!allowed) {
			throw new ApiException(ErrorCode.INVALID_STATUS_TRANSITION,
					"A restaurant in status " + status + " cannot be " + action + ".");
		}
	}

	// --- profile ---

	public void setName(String name) {
		this.name = name;
	}

	public void setSlug(String slug) {
		this.slug = slug;
	}

	public void setDescription(String description) {
		this.description = description;
	}

	public void setPhone(String phone) {
		this.phone = phone;
	}

	public void setWebsite(String website) {
		this.website = website;
	}

	public void setPriceLevel(Integer priceLevel) {
		this.priceLevel = priceLevel == null ? null : priceLevel.shortValue();
	}

	public void setTimeZone(String timeZone) {
		this.timeZone = timeZone;
	}

	public void setAddress(String line, String locality, String province, BigDecimal latitude, BigDecimal longitude) {
		this.addressLine = line;
		this.locality = locality;
		this.province = province;
		this.latitude = latitude;
		this.longitude = longitude;
	}

	public void setCuisines(Set<Cuisine> cuisines) {
		this.cuisines.clear();
		this.cuisines.addAll(cuisines);
	}

	public void replaceWeeklyHours(List<WeeklyInterval> intervals) {
		this.weeklyHours.clear();
		this.weeklyHours.addAll(intervals);
	}

	public void replaceBookingSettings(BookingSettings settings) {
		this.bookingSettings = settings;
	}

	public void touch(Instant now) {
		this.updatedAt = now;
	}

	// --- getters ---

	public UUID getId() {
		return id;
	}

	public String getSlug() {
		return slug;
	}

	public String getName() {
		return name;
	}

	public String getDescription() {
		return description;
	}

	public String getPhone() {
		return phone;
	}

	public String getWebsite() {
		return website;
	}

	public Integer getPriceLevel() {
		return priceLevel == null ? null : priceLevel.intValue();
	}

	public String getTimeZone() {
		return timeZone;
	}

	public String getAddressLine() {
		return addressLine;
	}

	public String getLocality() {
		return locality;
	}

	public String getProvince() {
		return province;
	}

	public BigDecimal getLatitude() {
		return latitude;
	}

	public BigDecimal getLongitude() {
		return longitude;
	}

	public RestaurantStatus getStatus() {
		return status;
	}

	public String getStatusReason() {
		return statusReason;
	}

	public BookingSettings getBookingSettings() {
		return bookingSettings;
	}

	public Instant getApprovedAt() {
		return approvedAt;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	public List<Cuisine> getCuisinesSorted() {
		return cuisines.stream().sorted(Comparator.comparing(Cuisine::getNameEn, String.CASE_INSENSITIVE_ORDER)).toList();
	}

	/** Weekly hours ordered by day, then opening time. */
	public List<WeeklyInterval> getWeeklyHours() {
		return weeklyHours.stream()
				.sorted(Comparator.comparingInt(WeeklyInterval::day).thenComparing(WeeklyInterval::opens))
				.toList();
	}
}
