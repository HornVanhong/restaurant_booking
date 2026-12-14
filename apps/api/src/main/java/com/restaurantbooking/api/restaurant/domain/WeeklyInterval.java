package com.restaurantbooking.api.restaurant.domain;

import java.time.LocalTime;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** One weekly opening interval in restaurant local time (D-011). {@code closes < opens} ends the next day. */
@Embeddable
public class WeeklyInterval {

	@Column(name = "day_of_week", nullable = false)
	private short day;

	@Column(name = "opens_at", nullable = false)
	private LocalTime opens;

	@Column(name = "closes_at", nullable = false)
	private LocalTime closes;

	protected WeeklyInterval() {
	}

	public WeeklyInterval(int day, LocalTime opens, LocalTime closes) {
		this.day = (short) day;
		this.opens = opens;
		this.closes = closes;
	}

	public int day() {
		return day;
	}

	public LocalTime opens() {
		return opens;
	}

	public LocalTime closes() {
		return closes;
	}
}
