package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.support.Bookings;
import com.restaurantbooking.api.support.Bookings.Venue;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TelegramStub;

/** With no bot token the channel is off and bookings work as before: NFR-016; SPEC-011 §2.1 (TC-244). */
@IntegrationTest
@TestPropertySource(properties = "app.telegram.bot-token=")
class TelegramOffIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	private TelegramPoller poller;

	@Autowired
	private NotificationPort port;

	@Test // TC-244
	@SuppressWarnings("unchecked")
	void withoutATokenNothingIsQueuedOrPolledAndTheOwnerIsTold() {
		Bookings bk = new Bookings(client, jdbc);
		Venue v = bk.venue(4);
		// Even a chat that is somehow linked gets nothing while the channel is off.
		jdbc.update("INSERT INTO telegram_chats (id, restaurant_id, chat_id, chat_type, locale, linked_by_user_id, "
				+ "linked_at) VALUES (?, ?, ?, 'private', 'en', ?, now())", UUID.randomUUID(), v.id(),
				TelegramStub.newChatId(false), v.owner().userId());

		UUID id = bk.bookOk(bk.fx().customer(), v, Bookings.at(v, Bookings.date(v, 3), "19:00"), 2);

		assertThat(bk.status(id)).isEqualTo("CONFIRMED");
		assertThat(jdbc.queryForObject("SELECT count(*) FROM notifications", Integer.class)).isZero();
		assertThat(poller.isRunning()).isFalse();
		assertThat(port).isNotInstanceOf(TelegramNotifications.class);
		Map<String, Object> view = bk.fx().get(v.owner(), v.ownerBase() + "/telegram").expectStatus().isOk()
				.returnResult(Map.class).getResponseBody();
		assertThat(view).containsEntry("enabled", false).containsEntry("available", false)
				.containsEntry("botUsername", null);
		bk.fx().post(v.owner(), v.ownerBase() + "/telegram/link-codes", null).expectStatus().isEqualTo(409)
				.expectBody().jsonPath("$.code").isEqualTo("TELEGRAM_DISABLED");
		assertThat(jdbc.queryForObject("SELECT count(*) FROM telegram_link_codes", Integer.class)).isZero();
	}
}
