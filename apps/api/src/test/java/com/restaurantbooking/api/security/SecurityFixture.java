package com.restaurantbooking.api.security;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.MediaType;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Images;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TelegramStub;
import com.restaurantbooking.api.support.TestApi;

/** One real restaurant with something behind every path variable, and one account per kind of caller. */
final class SecurityFixture {

	final Bookings bookings;
	final TestApi.Session admin;
	final TestApi.Session owner;
	final TestApi.Session otherOwner;
	final TestApi.Session customer;
	final TestApi.Session otherCustomer;
	final Map<String, String> values;

	SecurityFixture(Bookings bookings) {
		this.bookings = bookings;
		Restaurants fx = bookings.fx();
		admin = fx.admin();
		var venue = bookings.venue(4, 4);
		owner = venue.owner();
		otherOwner = fx.owner();
		customer = fx.customer();
		otherCustomer = fx.customer();
		String base = venue.ownerBase();
		String image = id(fx.upload(owner, venue.id(), Images.png(), "a.png", MediaType.IMAGE_PNG, "Room")
				.expectStatus().isCreated().returnResult(Map.class).getResponseBody());
		Map<?, ?> images = (Map<?, ?>) ((List<?>) fx.get(owner, base + "/images").expectStatus().isOk()
				.returnResult(List.class).getResponseBody()).get(0);
		String section = id(fx.post(owner, base + "/menu/sections", Map.of("name", "Mains")).expectStatus().isCreated()
				.returnResult(Map.class).getResponseBody());
		String item = id(fx.post(owner, base + "/menu/sections/" + section + "/items",
				Map.of("name", "Amok", "price", Map.of("amount", "8.50", "currency", "USD"))).expectStatus().isCreated()
				.returnResult(Map.class).getResponseBody());
		LocalDate date = Bookings.date(venue, 5);
		fx.put(owner, base + "/hours/exceptions/" + Bookings.date(venue, 9),
				Map.of("closed", true, "intervals", List.of())).expectStatus().isOk();
		UUID reservation = bookings.bookOk(customer, venue, Bookings.at(venue, date, "12:00"), 2);
		String table = fx.get(owner, base + "/tables").expectStatus().isOk().returnResult(List.class)
				.getResponseBody().stream().map(t -> (String) ((Map<?, ?>) t).get("id")).reduce((a, b) -> b)
				.orElseThrow().toString();
		String cuisine = fx.cuisine(admin, "Unused " + Restaurants.token()).toString();
		String mediaUrl = (String) images.get("url");
		// A linked Telegram chat (SPEC-011), added directly: linking goes through Telegram, not this API.
		UUID chat = UUID.randomUUID();
		bookings.jdbc().update("""
				INSERT INTO telegram_chats (id, restaurant_id, chat_id, chat_type, locale, linked_by_user_id, linked_at)
				VALUES (?, ?, ?, 'private', 'en', ?, now())
				""", chat, venue.id(), TelegramStub.newChatId(false), owner.userId());
		values = Map.ofEntries(Map.entry("restaurant", venue.id().toString()), Map.entry("slug", venue.slug()),
				Map.entry("image", image), Map.entry("media", mediaUrl.substring(mediaUrl.lastIndexOf('/') + 1)),
				Map.entry("section", section), Map.entry("item", item), Map.entry("table", table),
				Map.entry("reservation", reservation.toString()), Map.entry("cuisine", cuisine),
				Map.entry("user", fx.customer().userId().toString()),
				Map.entry("date", Bookings.date(venue, 9).toString()), Map.entry("chat", chat.toString()));
	}

	private static String id(Map<?, ?> body) {
		return (String) body.get("id");
	}

	/** Fills the path variables with this fixture's real ids. */
	String path(String pattern) {
		String path = pattern.replace("{restaurantId}", values.get("restaurant")).replace("{slug}", values.get("slug"))
				.replace("{imageId}", values.get("image")).replace("{key}", values.get("media"))
				.replace("{sectionId}", values.get("section")).replace("{itemId}", values.get("item"))
				.replace("{tableId}", values.get("table")).replace("{reservationId}", values.get("reservation"))
				.replace("{date}", values.get("date")).replace("{chatId}", values.get("chat"));
		if (path.contains("{id}")) {
			String kind = pattern.startsWith("/api/v1/owner/restaurants/") ? "restaurant"
					: pattern.startsWith("/api/v1/admin/restaurants/") ? "restaurant"
					: pattern.startsWith("/api/v1/admin/users/") ? "user"
					: pattern.startsWith("/api/v1/admin/cuisines/") ? "cuisine" : "reservation";
			path = path.replace("{id}", values.get(kind));
		}
		return path;
	}
}
