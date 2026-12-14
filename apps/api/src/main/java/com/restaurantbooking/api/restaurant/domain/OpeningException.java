package com.restaurantbooking.api.restaurant.domain;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

/** Hours for one local date that replace the weekly hours (D-011). No intervals means closed. */
@Entity
@Table(name = "opening_exceptions")
public class OpeningException {

	@Id
	private UUID id;

	@Column(name = "restaurant_id", nullable = false)
	private UUID restaurantId;

	@Column(name = "local_date", nullable = false)
	private LocalDate date;

	@Column(nullable = false)
	private boolean closed;

	@Column(length = 100)
	private String note;

	@ElementCollection
	@CollectionTable(name = "opening_exception_intervals", joinColumns = @JoinColumn(name = "exception_id"))
	private List<DailyInterval> intervals = new ArrayList<>();

	protected OpeningException() {
	}

	public OpeningException(UUID restaurantId, LocalDate date) {
		this.id = UUID.randomUUID();
		this.restaurantId = restaurantId;
		this.date = date;
	}

	public void set(boolean closed, List<DailyInterval> intervals, String note) {
		this.closed = closed;
		this.note = note;
		this.intervals.clear();
		this.intervals.addAll(intervals);
	}

	public UUID getId() {
		return id;
	}

	public LocalDate getDate() {
		return date;
	}

	public boolean isClosed() {
		return closed;
	}

	public String getNote() {
		return note;
	}

	public List<DailyInterval> getIntervals() {
		return intervals;
	}
}
