package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BooleanSupplier;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Telegram;
import com.restaurantbooking.api.support.TelegramStub;
import com.restaurantbooking.api.support.TelegramStub.Answer;
import com.restaurantbooking.api.support.TelegramStub.Call;

/** Delivery failures never touch the booking: NFR-016; SPEC-011 §2.6 (TC-239, TC-241, TC-242, TC-253). */
@IntegrationTest
@ExtendWith(OutputCaptureExtension.class)
class AlertRetryIT {

	/** The throwaway token of application-test.yaml. */
	private static final String TOKEN = "test-only-telegram-token";

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	private record Setup(Bookings bk, Telegram tg, Venue v, long chat, UUID chatRow) {
	}

	private Setup linked(boolean group) {
		Bookings bk = new Bookings(client, jdbc);
		Telegram tg = new Telegram(bk);
		Venue v = bk.venue(4, 4);
		long chat = TelegramStub.newChatId(group);
		UUID row = tg.link(v, chat, group);
		return new Setup(bk, tg, v, chat, row);
	}

	private UUID book(Setup s, int daysAhead) {
		return s.bk().bookOk(s.bk().fx().customer(), s.v(), Bookings.at(s.v(), Bookings.date(s.v(), daysAhead), "19:00"),
				2);
	}

	private Map<String, Object> notification(UUID reservation) {
		return jdbc.queryForMap("SELECT status, attempts, last_error FROM notifications WHERE reservation_id = ?",
				reservation);
	}

	private static void await(Duration limit, BooleanSupplier condition) {
		Instant end = Instant.now().plus(limit);
		while (!condition.getAsBoolean()) {
			assertThat(Instant.now()).as("waited %s", limit).isBefore(end);
			try {
				Thread.sleep(100);
			}
			catch (InterruptedException ex) {
				Thread.currentThread().interrupt();
				return;
			}
		}
	}

	@Test // TC-239
	void whenTelegramNeverAnswersTheBookingIsUnaffectedAndTheFailureIsRecordedAfterFiveTries(CapturedOutput output) {
		Setup s = linked(false);
		s.tg().stub().script(s.chat(), Answer.silent(), Answer.silent(), Answer.silent(), Answer.silent(),
				Answer.silent());
		int before = s.tg().stub().sendCallsTo(s.chat()).size();

		Instant start = Instant.now();
		UUID id = book(s, 3);
		Duration took = Duration.between(start, Instant.now());

		assertThat(took).as("booking time").isLessThan(Duration.ofSeconds(1));
		assertThat(s.bk().status(id)).isEqualTo("CONFIRMED");
		await(Duration.ofSeconds(40), () -> "FAILED".equals(notification(id).get("status")));
		assertThat(notification(id)).containsEntry("attempts", 5).containsEntry("last_error", "timed out");
		List<Call> tries = s.tg().stub().sendCallsTo(s.chat());
		assertThat(tries).hasSize(before + 5);
		for (int i = before + 1; i < tries.size(); i++) {
			assertThat(Duration.between(tries.get(i - 1).at(), tries.get(i).at())).as("gap before try %d", i)
					.isGreaterThanOrEqualTo(Duration.ofSeconds(1));
		}
		assertThat(jdbc.queryForMap("SELECT last_result, last_error FROM telegram_chats WHERE id = ?", s.chatRow()))
				.containsEntry("last_result", "FAILED").containsEntry("last_error", "timed out");
		UUID notificationId = jdbc.queryForObject("SELECT id FROM notifications WHERE reservation_id = ?", UUID.class,
				id);
		assertThat(output.getAll()).contains("Telegram alert failed: notification=" + notificationId + " chat="
				+ s.chatRow() + " event=CREATED tries=5 reason=timed out");
		assertThat(s.bk().status(id)).isEqualTo("CONFIRMED");
	}

	@Test // TC-241
	void aTemporaryFailureIsRetriedAndDeliveredOnceRespectingRetryAfter() {
		Setup s = linked(false);
		s.tg().stub().script(s.chat(), Answer.error(500, "Internal Server Error"),
				Answer.error(429, "Too Many Requests: retry after 3", "{\"retry_after\":3}"));
		int before = s.tg().stub().sendCallsTo(s.chat()).size();

		UUID id = book(s, 3);
		await(Duration.ofSeconds(20), () -> "SENT".equals(notification(id).get("status")));

		List<Call> tries = s.tg().stub().sendCallsTo(s.chat()).subList(before, before + 3);
		assertThat(s.tg().stub().sendCallsTo(s.chat())).hasSize(before + 3);
		assertThat(Duration.between(tries.get(1).at(), tries.get(2).at())).as("wait after 429")
				.isGreaterThanOrEqualTo(Duration.ofSeconds(3));
		assertThat(notification(id)).containsEntry("attempts", 3).containsEntry("last_error", null);
		assertThat(s.tg().alerts(s.chat())).hasSize(3); // three tries of the same text; one was delivered
		assertThat(jdbc.queryForObject("SELECT last_result FROM telegram_chats WHERE id = ?", String.class, s.chatRow()))
				.isEqualTo("SENT");
	}

	@Test // TC-242
	void aPermanentRefusalStopsAtOnceAndAMovedGroupIsFollowed() {
		Setup kicked = linked(true);
		kicked.tg().stub().script(kicked.chat(), Answer.error(403, "Forbidden: bot was kicked from the group chat"));
		Setup missing = linked(false);
		missing.tg().stub().script(missing.chat(), Answer.error(400, "Bad Request: chat not found"));
		Setup moved = linked(true);
		long newId = TelegramStub.newChatId(true);
		moved.tg().stub().script(moved.chat(), Answer.error(400, "Bad Request: group chat was upgraded to a supergroup chat",
				"{\"migrate_to_chat_id\":" + newId + "}"));

		UUID a = book(kicked, 3);
		UUID b = book(missing, 3);
		UUID c = book(moved, 3);
		await(Duration.ofSeconds(15), () -> !"PENDING".equals(notification(a).get("status"))
				&& !"PENDING".equals(notification(b).get("status")) && "SENT".equals(notification(c).get("status")));
		Telegram.settle();

		assertThat(notification(a)).containsEntry("status", "FAILED").containsEntry("attempts", 1)
				.containsEntry("last_error", "HTTP 403: Forbidden: bot was kicked from the group chat");
		assertThat(jdbc.queryForMap("SELECT last_result, last_error FROM telegram_chats WHERE id = ?", kicked.chatRow()))
				.containsEntry("last_result", "FAILED")
				.containsEntry("last_error", "HTTP 403: Forbidden: bot was kicked from the group chat");
		assertThat(notification(b)).containsEntry("status", "FAILED").containsEntry("attempts", 1);
		assertThat(notification(c)).containsEntry("status", "SENT").containsEntry("attempts", 1);
		assertThat(jdbc.queryForObject("SELECT chat_id FROM telegram_chats WHERE id = ?", Long.class, moved.chatRow()))
				.isEqualTo(newId);
		assertThat(moved.tg().stub().sentTo(newId)).singleElement().asString().startsWith("🔔 New booking · ");
	}

	@Test // TC-253
	void theBotTokenAppearsInNoLogRecordOrResponse(CapturedOutput output) {
		Setup s = linked(false);
		s.tg().stub().script(s.chat(), Answer.error(403, "Forbidden at /bot" + TOKEN + "/sendMessage"));
		s.tg().stub().failNextGetUpdates(Answer.error(409, "Conflict: other getUpdates with bot" + TOKEN));

		UUID id = book(s, 3);
		await(Duration.ofSeconds(15), () -> "FAILED".equals(notification(id).get("status")));
		Telegram.settle();

		assertThat((String) notification(id).get("last_error")).contains("***").doesNotContain(TOKEN);
		assertThat(jdbc.queryForObject("SELECT last_error FROM telegram_chats WHERE id = ?", String.class, s.chatRow()))
				.contains("***").doesNotContain(TOKEN);
		String view = s.bk().fx().get(s.v().owner(), s.v().ownerBase() + "/telegram").expectStatus().isOk()
				.returnResult(String.class).getResponseBody();
		assertThat(view).contains("***").doesNotContain(TOKEN);
		assertThat(output.getAll()).doesNotContain(TOKEN);
	}
}
