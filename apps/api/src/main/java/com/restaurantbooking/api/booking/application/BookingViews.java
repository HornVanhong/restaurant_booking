package com.restaurantbooking.api.booking.application;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.restaurantbooking.api.booking.domain.CancelledBy;
import com.restaurantbooking.api.booking.domain.ReservationSource;
import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.booking.infrastructure.DiningTableRepository.TableRow;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.ReservationRow;
import com.restaurantbooking.api.restaurant.domain.BookingSettings;
import com.restaurantbooking.api.restaurant.domain.LocalTimes;

/** Response shapes of SPEC-003 §3.4 (exact key sets). Customers never see table data. */
public final class BookingViews {

	private BookingViews() {
	}

	public record BookingSettingsView(int slotIntervalMinutes, int durationMinutes, int bufferMinutes, int horizonDays,
			int minLeadMinutes, int partySizeMin, int partySizeMax, int customerCancelCutoffMinutes) {

		public static BookingSettingsView of(BookingSettings s) {
			return new BookingSettingsView(s.slotIntervalMinutes(), s.durationMinutes(), s.bufferMinutes(),
					s.horizonDays(), s.minLeadMinutes(), s.partySizeMin(), s.partySizeMax(),
					s.customerCancelCutoffMinutes());
		}
	}

	public record TableView(UUID id, String label, int minCapacity, int capacity, String area, boolean active,
			Instant createdAt, Instant updatedAt) {

		static TableView of(TableRow t) {
			return new TableView(t.id(), t.label(), t.minCapacity(), t.capacity(), t.area(), t.active(), t.createdAt(),
					t.updatedAt());
		}
	}

	public record SlotView(String time, Instant startsAt) {
	}

	public record AvailabilityView(LocalDate date, String timeZone, int partySize, int durationMinutes,
			List<SlotView> slots) {
	}

	public record RestaurantRef(String slug, String name, String timeZone) {
	}

	public record CustomerReservationView(UUID id, String reference, ReservationStatus status, RestaurantRef restaurant,
			Instant startsAt, Instant endsAt, LocalDate localDate, String localTime, int partySize, String notes,
			boolean cancellable, Instant cancellationDeadline, CancelledBy cancelledBy, String cancellationReason,
			Instant createdAt) {

		static CustomerReservationView of(ReservationRow r, Instant now) {
			ZonedDateTime local = r.startsAt().atZone(ZoneId.of(r.timeZone()));
			Instant deadline = r.startsAt().minus(Duration.ofMinutes(r.cancelCutoffMinutes()));
			boolean cancellable = r.status() == ReservationStatus.CONFIRMED && !now.isAfter(deadline);
			return new CustomerReservationView(r.id(), r.reference(), r.status(),
					new RestaurantRef(r.restaurantSlug(), r.restaurantName(), r.timeZone()), r.startsAt(), r.endsAt(),
					local.toLocalDate(), LocalTimes.format(local.toLocalTime()), r.partySize(), r.notes(), cancellable,
					deadline, r.cancelledBy(), r.cancellationReason(), r.createdAt());
		}
	}

	public record TableRef(UUID id, String label) {
	}

	public record GuestView(String name, String phone) {
	}

	public record OwnerReservationView(UUID id, String reference, ReservationStatus status, Instant startsAt,
			Instant endsAt, LocalDate localDate, String localTime, int partySize, TableRef table, GuestView guest,
			String notes, CancelledBy cancelledBy, String cancellationReason, Instant statusChangedAt,
			Instant createdAt, ReservationSource source) {

		static OwnerReservationView of(ReservationRow r) {
			ZonedDateTime local = r.startsAt().atZone(ZoneId.of(r.timeZone()));
			return new OwnerReservationView(r.id(), r.reference(), r.status(), r.startsAt(), r.endsAt(),
					local.toLocalDate(), LocalTimes.format(local.toLocalTime()), r.partySize(),
					new TableRef(r.tableId(), r.tableLabel()), new GuestView(r.guestName(), r.guestPhone()), r.notes(),
					r.cancelledBy(), r.cancellationReason(), r.statusChangedAt(), r.createdAt(), r.source());
		}
	}

	public record StatusTotals(long reservations, long covers) {
	}

	public record AnalyticsDay(LocalDate date, long confirmed, long completed, long cancelled, long noShow, long covers) {
	}

	/** Booking figures of one restaurant (SPEC-005 §3.1). Counts only: no personal data. */
	public record AnalyticsView(LocalDate from, LocalDate to, String timeZone, StatusTotals totals,
			Map<ReservationStatus, StatusTotals> byStatus, List<AnalyticsDay> days) {
	}
}
