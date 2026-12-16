package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.Telegram;
import com.restaurantbooking.api.support.TelegramStub;
import com.restaurantbooking.api.support.TestApi;

/** Which reservation changes send which alert: FR-016, NFR-016; SPEC-011 §2.4, §2.5 (TC-236 to TC-238, TC-243). */
@IntegrationTest
class AlertDeliveryIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@LocalServerPort
	private int port;

	private TestApi.Session customer(Restaurants fx, String name, String phone) {
		TestApi.Session customer = fx.customer();
		jdbc.update("UPDATE users SET display_name = ?, phone = ? WHERE id = ?", name, phone, customer.userId());
		return customer;
	}

	private String name(Venue v) {
		return jdbc.queryForObject("SELECT name FROM restaurants WHERE id = ?", String.class, v.id());
	}

	@Test // TC-236
	void anOnlineBookingSendsOneAlertWithTheBookingFactsAndNoContactDetails() {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);
		long chat = TelegramStub.newChatId(false);
		UUID chatRow = tg.link(v, chat, false);
		LocalDate d = Bookings.date(v, 3);
		TestApi.Session guest = customer(bk.fx(), "Sokha Chan", "+85512999888");

		UUID id = bk.bookOk(guest, v, Bookings.at(v, d, "19:00"), 3);
		TelegramStub.await(() -> tg.alerts(chat).size() == 1);
		Telegram.settle();

		String reference = jdbc.queryForObject("SELECT reference FROM reservations WHERE id = ?", String.class, id);
		assertThat(tg.alerts(chat)).singleElement().isEqualTo("🔔 New booking · " + name(v) + "\n"
				+ AlertMessages.date(d.atTime(19, 0).atZone(v.zoneId()), false) + ", 19:00\n"
				+ "3 people · Sokha\n"
				+ "Reference " + reference + "\n"
				+ "https://web.test/en/owner/restaurants/" + v.id() + "/reservations?date=" + d);
		assertThat(String.join("\n", tg.stub().sentTo(chat))).doesNotContain("+85512999888", "Chan");
		var call = tg.stub().sendCallsTo(chat).getLast();
		assertThat(call.body().path("link_preview_options").path("is_disabled").asBoolean()).isTrue();
		assertThat(call.body().has("parse_mode")).isFalse();
		TelegramStub.await(() -> "SENT".equals(jdbc.queryForObject(
				"SELECT status FROM notifications WHERE reservation_id = ?", String.class, id)));
		assertThat(jdbc.queryForMap("SELECT last_result, last_error FROM telegram_chats WHERE id = ?", chatRow))
				.containsEntry("last_result", "SENT").containsEntry("last_error", null);
	}

	@Test // TC-237
	void customerAndAdministratorCancellationsAlertButTheOwnersOwnActionsDoNot() {
		Bookings bk = new Bookings(client, jdbc);
		Restaurants fx = bk.fx();
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4, 4, 4, 4);
		long chat = TelegramStub.newChatId(true);
		tg.link(v, chat, true);
		LocalDate d = Bookings.date(v, 4);
		TestApi.Session guest = customer(fx, "Dara Sok", null);
		UUID byGuest = bk.bookOk(guest, v, Bookings.at(v, d, "12:00"), 2);
		UUID byAdmin = bk.bookOk(customer(fx, "Vanna Lim", null), v, Bookings.at(v, d, "13:00"), 2);
		UUID byOwner = bk.bookOk(customer(fx, "Rith Kem", null), v, Bookings.at(v, d, "14:00"), 2);
		TelegramStub.await(() -> tg.alerts(chat).size() == 3);

		fx.post(guest, "/api/v1/me/reservations/" + byGuest + "/cancel", Map.of()).expectStatus().isOk();
		fx.post(fx.admin(), "/api/v1/admin/reservations/" + byAdmin + "/cancel", Map.of("reason", "Closed"))
				.expectStatus().isOk();
		TelegramStub.await(() -> tg.alerts(chat).size() == 5);

		// The owner's own actions: cancel, an owner-entered booking, complete and no-show.
		fx.post(v.owner(), v.ownerBase() + "/reservations/" + byOwner + "/cancel", Map.of("reason", "Full"))
				.expectStatus().isOk();
		fx.post(v.owner(), v.ownerBase() + "/reservations", Map.of("source", "PHONE", "guestName", "Phone guest",
				"startsAt", Bookings.at(v, d, "15:00"), "partySize", 2)).expectStatus().isCreated();
		UUID table = jdbc.queryForObject("SELECT id FROM dining_tables WHERE restaurant_id = ? LIMIT 1", UUID.class,
				v.id());
		UUID started = bk.seed(v, table, guest, Instant.now().minusSeconds(1800), 90, "CONFIRMED");
		UUID missed = bk.seed(v, table, guest, Instant.now().minusSeconds(3 * 86400), 90, "CONFIRMED");
		fx.post(v.owner(), v.ownerBase() + "/reservations/" + started + "/complete", null).expectStatus().isOk();
		fx.post(v.owner(), v.ownerBase() + "/reservations/" + missed + "/no-show", null).expectStatus().isOk();
		Telegram.settle();

		List<String> alerts = tg.alerts(chat);
		assertThat(alerts).hasSize(5);
		// Sent in the same batch, so in either order.
		assertThat(alerts.subList(3, 5)).satisfiesExactlyInAnyOrder(
				a -> assertThat(a).startsWith("❌ Cancelled by the guest · ").contains("12:00", "Dara"),
				a -> assertThat(a).startsWith("❌ Cancelled by the platform · ").contains("13:00", "Vanna")
						.doesNotContain("Closed"));
		assertThat(jdbc.queryForList("SELECT event FROM notifications WHERE restaurant_id = ? ORDER BY created_at",
				String.class, v.id())).containsExactlyInAnyOrder("CREATED", "CREATED", "CREATED", "CANCELLED_BY_CUSTOMER",
						"CANCELLED_BY_ADMIN");
	}

	@Test // TC-238
	void eachChatGetsTheLanguageOfTheOwnerWhoLinkedIt() {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);
		long english = TelegramStub.newChatId(false);
		long khmer = TelegramStub.newChatId(true);
		tg.link(v, english, false);
		tg.language(v.owner(), "km");
		tg.link(v, khmer, true);
		tg.language(v.owner(), "en"); // the chat keeps the language it was linked with (§9.1 #6)
		LocalDate d = Bookings.date(v, 3);

		bk.bookOk(customer(bk.fx(), "Sokha", null), v, Bookings.at(v, d, "19:00"), 1);
		TelegramStub.await(() -> tg.alerts(english).size() == 1 && tg.alerts(khmer).size() == 1);

		assertThat(tg.alerts(english).getFirst()).startsWith("🔔 New booking · ").contains("1 person · Sokha", "/en/owner/");
		assertThat(tg.alerts(khmer).getFirst()).startsWith("🔔 ការកក់ថ្មី · ")
				.contains(AlertMessages.date(d.atTime(19, 0).atZone(v.zoneId()), true) + ", 19:00", "1 នាក់ · Sokha",
						"លេខកូដយោង ", "/km/owner/");
	}

	@Test // TC-243
	void aBookingThatLosesTheRaceOrIsReplayedQueuesNothingMore() throws Exception {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4);
		long chat = TelegramStub.newChatId(false);
		tg.link(v, chat, false);
		String start = Bookings.at(v, Bookings.date(v, 3), "19:00");
		List<Bookings.Call> calls = new ArrayList<>();
		for (int i = 0; i < 4; i++) {
			calls.add(Bookings.bookCall(bk.fx().customer(), v, start, 4, null));
		}

		List<Bookings.Result> results = Bookings.concurrently(port, calls);
		assertThat(results.stream().filter(r -> r.status() == 201)).hasSize(1);
		assertThat(results.stream().filter(r -> r.status() == 409)).hasSize(3);

		TestApi.Session again = bk.fx().customer();
		String other = Bookings.at(v, Bookings.date(v, 5), "19:00");
		assertThat(Bookings.concurrently(port, List.of(Bookings.bookCall(again, v, other, 2, "same-key-243")))
				.getFirst().status()).isEqualTo(201);
		assertThat(Bookings.concurrently(port, List.of(Bookings.bookCall(again, v, other, 2, "same-key-243")))
				.getFirst().status()).isEqualTo(200);
		TelegramStub.await(() -> tg.alerts(chat).size() == 2);
		Telegram.settle();

		assertThat(tg.alerts(chat)).hasSize(2);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM notifications WHERE restaurant_id = ?", Integer.class,
				v.id())).isEqualTo(2);
	}
}
