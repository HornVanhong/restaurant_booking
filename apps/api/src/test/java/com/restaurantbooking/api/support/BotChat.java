package com.restaurantbooking.api.support;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;

import com.restaurantbooking.api.support.TelegramStub.Call;

import tools.jackson.databind.JsonNode;

/** Test steps for talking to the bot without a code (SPEC-012, SPEC-013) through {@link TelegramStub}. */
public final class BotChat {

	private final JdbcTemplate jdbc;
	private final TelegramStub stub = TelegramStub.get();

	public BotChat(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public TelegramStub stub() {
		return stub;
	}

	/** Sends a message from a chat and waits until the poller has moved past it and sent any reply. */
	public void say(long chat, String type, String text, String language) {
		long id = stub.message(chat, type, "private".equals(type) ? null : "Kitchen", text, language);
		TelegramStub.await(() -> jdbc.queryForObject("SELECT update_offset FROM telegram_poll_state", Long.class) > id);
		Telegram.settle();
	}

	/** Says something in a private chat and returns the one reply. */
	public Call ask(long chat, String text, String language) {
		int before = stub.sendCallsTo(chat).size();
		say(chat, "private", text, language);
		List<Call> calls = stub.sendCallsTo(chat);
		assertThat(calls).as(text).hasSize(before + 1);
		return calls.getLast();
	}

	public Call only(long chat) {
		List<Call> calls = stub.sendCallsTo(chat);
		assertThat(calls).hasSize(1);
		return calls.getFirst();
	}

	/** The text of a message or the caption of a photo. */
	public static String text(Call call) {
		return call.body().has("caption") ? call.body().path("caption").asString() : call.body().path("text").asString();
	}

	/** Buttons under the message, one string per row: {@code text -> web_app:url | text -> url:url}. */
	public static List<String> inline(Call call) {
		return rows(call.body().path("reply_markup").path("inline_keyboard"));
	}

	/** The menu under the message field, one string per row; a plain button is {@code text -> text}. */
	public static List<String> menu(Call call) {
		return rows(call.body().path("reply_markup").path("keyboard"));
	}

	private static List<String> rows(JsonNode keyboard) {
		List<String> out = new ArrayList<>();
		for (JsonNode row : keyboard) {
			List<String> r = new ArrayList<>();
			for (JsonNode b : row) {
				String target = b.has("web_app") ? "web_app:" + b.path("web_app").path("url").asString()
						: b.has("url") ? "url:" + b.path("url").asString() : "text";
				r.add(b.path("text").asString() + " -> " + target);
			}
			out.add(String.join(" | ", r));
		}
		return out;
	}
}
