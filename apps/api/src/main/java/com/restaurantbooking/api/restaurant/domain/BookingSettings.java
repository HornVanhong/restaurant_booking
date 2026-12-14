package com.restaurantbooking.api.restaurant.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Per-restaurant booking rules (FR-008, D-002, SPEC-003 §2.2). Field defaults are the D-002 defaults. */
@Embeddable
public class BookingSettings {

	public static final int MAX_PARTY_SIZE = 50;

	@Column(name = "slot_interval_minutes", nullable = false)
	private short slotIntervalMinutes = 15;

	@Column(name = "duration_minutes", nullable = false)
	private short durationMinutes = 90;

	@Column(name = "buffer_minutes", nullable = false)
	private short bufferMinutes = 0;

	@Column(name = "horizon_days", nullable = false)
	private short horizonDays = 60;

	@Column(name = "min_lead_minutes", nullable = false)
	private int minLeadMinutes = 60;

	@Column(name = "party_size_min", nullable = false)
	private short partySizeMin = 1;

	@Column(name = "party_size_max", nullable = false)
	private short partySizeMax = 20;

	@Column(name = "customer_cancel_cutoff_minutes", nullable = false)
	private int customerCancelCutoffMinutes = 120;

	public BookingSettings() {
	}

	/** Values must already be validated (SPEC-003 §2.2). */
	public BookingSettings(int slotIntervalMinutes, int durationMinutes, int bufferMinutes, int horizonDays,
			int minLeadMinutes, int partySizeMin, int partySizeMax, int customerCancelCutoffMinutes) {
		this.slotIntervalMinutes = (short) slotIntervalMinutes;
		this.durationMinutes = (short) durationMinutes;
		this.bufferMinutes = (short) bufferMinutes;
		this.horizonDays = (short) horizonDays;
		this.minLeadMinutes = minLeadMinutes;
		this.partySizeMin = (short) partySizeMin;
		this.partySizeMax = (short) partySizeMax;
		this.customerCancelCutoffMinutes = customerCancelCutoffMinutes;
	}

	public int slotIntervalMinutes() {
		return slotIntervalMinutes;
	}

	public int durationMinutes() {
		return durationMinutes;
	}

	public int bufferMinutes() {
		return bufferMinutes;
	}

	public int horizonDays() {
		return horizonDays;
	}

	public int minLeadMinutes() {
		return minLeadMinutes;
	}

	public int partySizeMin() {
		return partySizeMin;
	}

	public int partySizeMax() {
		return partySizeMax;
	}

	public int customerCancelCutoffMinutes() {
		return customerCancelCutoffMinutes;
	}
}
