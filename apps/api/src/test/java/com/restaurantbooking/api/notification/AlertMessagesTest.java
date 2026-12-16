package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.restaurantbooking.api.notification.AlertMessages.Booking;

/** TC-252 (FR-016, FR-Q-016): alert text. */
class AlertMessagesTest {

	private static final UUID RESTAURANT = UUID.fromString("00000000-0000-0000-0000-0000000000aa");

	private static Booking booking(String guest, String start, String zone, int party) {
		return new Booking(RESTAURANT, "Lotus Courtyard", Instant.parse(start), zone, party, "AB12CD34", guest);
	}

	@Test
	void englishAlertInThePhnomPenhZone() {
		assertThat(AlertMessages.alert("en", AlertEvent.CREATED,
				booking("Sok Dara", "2027-01-15T12:00:00Z", "Asia/Phnom_Penh", 3), "https://example.com/"))
				.isEqualTo("""
						🔔 New booking · Lotus Courtyard
						Friday 15 January 2027, 19:00
						3 people · Sok
						Reference AB12CD34
						https://example.com/en/owner/restaurants/00000000-0000-0000-0000-0000000000aa/reservations?date=2027-01-15""");
	}

	@Test
	void khmerAlertAndAnotherZoneAcrossMidnight() {
		assertThat(AlertMessages.alert("km", AlertEvent.CANCELLED_BY_CUSTOMER,
				booking("Dara", "2027-01-15T17:30:00Z", "Asia/Phnom_Penh", 1), "https://example.com"))
				.isEqualTo("""
						❌ ភ្ញៀវបានបោះបង់ការកក់ · Lotus Courtyard
						សៅរ៍ 16 មករា 2027, 00:30
						1 នាក់ · Dara
						លេខកូដយោង AB12CD34
						https://example.com/km/owner/restaurants/00000000-0000-0000-0000-0000000000aa/reservations?date=2027-01-16""");
		assertThat(AlertMessages.alert("en", AlertEvent.CANCELLED_BY_ADMIN,
				booking("Anna", "2027-07-01T17:00:00Z", "Europe/Berlin", 1), "https://example.com"))
				.startsWith("❌ Cancelled by the platform · Lotus Courtyard\nThursday 1 July 2027, 19:00\n1 person · Anna\n");
	}

	@Test
	void firstWordOnlyCutToThirtyCharacters() {
		assertThat(AlertMessages.firstName("  Sok   Dara ")).isEqualTo("Sok");
		assertThat(AlertMessages.firstName("ស៊ុន ដារ៉ា")).isEqualTo("ស៊ុន");
		assertThat(AlertMessages.firstName("A".repeat(40) + " B")).isEqualTo("A".repeat(30));
		String text = AlertMessages.alert("en", AlertEvent.CREATED,
				booking("Sokha Chan", "2027-01-15T12:00:00Z", "Asia/Phnom_Penh", 2), "https://example.com");
		assertThat(text).doesNotContain("Chan", "<", "*", "_");
	}
}
