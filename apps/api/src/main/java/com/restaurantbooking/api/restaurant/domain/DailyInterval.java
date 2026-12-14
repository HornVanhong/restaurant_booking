package com.restaurantbooking.api.restaurant.domain;

import java.time.LocalTime;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** An opening interval on one specific date (exception). {@code closes < opens} ends the next day. */
@Embeddable
public class DailyInterval {

	@Column(name = "opens_at", nullable = false)
	private LocalTime opens;

	@Column(name = "closes_at", nullable = false)
	private LocalTime closes;

	protected DailyInterval() {
	}

	public DailyInterval(LocalTime opens, LocalTime closes) {
		this.opens = opens;
		this.closes = closes;
	}

	public LocalTime opens() {
		return opens;
	}

	public LocalTime closes() {
		return closes;
	}
}
