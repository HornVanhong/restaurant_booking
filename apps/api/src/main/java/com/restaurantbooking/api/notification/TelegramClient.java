package com.restaurantbooking.api.notification;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The few Telegram Bot API calls the platform makes (SPEC-011 §3). The token is part of every URL, so no URL is ever
 * logged, and every error text passes through {@link #mask} before anyone sees it (§7).
 */
public class TelegramClient {

	/** What happened to a call. */
	public sealed interface Result {
	}

	public record Ok(JsonNode result) implements Result {
	}

	/** {@code permanent}: retrying cannot help (bot blocked or removed, chat not found). */
	public record Failure(boolean permanent, int status, String reason, Duration retryAfter, Long migrateToChatId)
			implements Result {
	}

	/** {@code languageCode}: what Telegram reports for the sender, used only to word a reply (SPEC-012 §2.3). */
	public record Update(long updateId, long chatId, String chatType, String chatTitle, String text, String languageCode) {
	}

	private final HttpClient http;
	private final JsonMapper json;
	private final URI base;
	private final String token;
	private final Duration readTimeout;

	public TelegramClient(TelegramProperties properties, JsonMapper json) {
		this.json = json;
		this.base = properties.apiBaseUrl();
		this.token = properties.botToken();
		this.readTimeout = properties.readTimeout();
		this.http = HttpClient.newBuilder().connectTimeout(properties.connectTimeout())
				.followRedirects(HttpClient.Redirect.NEVER).build();
	}

	/** Replaces the token wherever it appears, and cuts the text to 200 characters. */
	public String mask(String text) {
		if (text == null) {
			return null;
		}
		String masked = token == null || token.isEmpty() ? text : text.replace(token, "***");
		return masked.length() > 200 ? masked.substring(0, 200) : masked;
	}

	public Result getMe() {
		return call("getMe", Map.of(), readTimeout);
	}

	public Result sendMessage(long chatId, String text) {
		return sendMessage(chatId, text, null, false);
	}

	/**
	 * {@code keyboard}: inline keyboard rows (SPEC-012 §3), or null; {@code html}: the text uses Telegram's HTML parse
	 * mode (greeting only; alerts stay plain, SPEC-011 §2.5).
	 */
	public Result sendMessage(long chatId, String text, List<List<Map<String, Object>>> keyboard, boolean html) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("chat_id", chatId);
		body.put("text", text);
		body.put("link_preview_options", Map.of("is_disabled", true));
		if (html) {
			body.put("parse_mode", "HTML");
		}
		if (keyboard != null) {
			body.put("reply_markup", Map.of("inline_keyboard", keyboard));
		}
		return call("sendMessage", body, readTimeout);
	}

	/** A picture Telegram fetches from {@code photoUrl}, with an HTML caption (SPEC-012 §2.2). */
	public Result sendPhoto(long chatId, String photoUrl, String htmlCaption, List<List<Map<String, Object>>> keyboard) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("chat_id", chatId);
		body.put("photo", photoUrl);
		body.put("caption", htmlCaption);
		body.put("parse_mode", "HTML");
		if (keyboard != null) {
			body.put("reply_markup", Map.of("inline_keyboard", keyboard));
		}
		return call("sendPhoto", body, readTimeout);
	}

	public Result getUpdates(long offset, Duration pollTimeout) {
		return call("getUpdates", Map.of("offset", offset, "timeout", pollTimeout.toSeconds(), "allowed_updates",
				List.of("message")), pollTimeout.plus(readTimeout));
	}

	/** The message updates of a {@code getUpdates} result; any other kind is returned with no text, to be skipped. */
	public static List<Update> updates(JsonNode result) {
		List<Update> updates = new ArrayList<>();
		for (JsonNode node : result) {
			long id = node.path("update_id").asLong();
			JsonNode message = node.path("message");
			JsonNode chat = message.path("chat");
			if (message.isMissingNode() || !chat.path("id").isNumber() || !message.path("text").isString()) {
				updates.add(new Update(id, 0, null, null, null, null));
				continue;
			}
			updates.add(new Update(id, chat.path("id").asLong(), chat.path("type").asString(""),
					chat.path("title").isString() ? chat.path("title").asString() : null, message.path("text").asString(),
					message.path("from").path("language_code").isString()
							? message.path("from").path("language_code").asString() : null));
		}
		return updates;
	}

	private Result call(String method, Map<String, ?> body, Duration timeout) {
		HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/bot" + token + "/" + method))
				.timeout(timeout)
				.header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body), StandardCharsets.UTF_8))
				.build();
		HttpResponse<String> response;
		try {
			response = http.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
		}
		catch (HttpTimeoutException ex) {
			return new Failure(false, 0, "timed out", null, null);
		}
		catch (IOException ex) {
			return new Failure(false, 0, mask("network error: " + ex.getClass().getSimpleName()
					+ (ex.getMessage() == null ? "" : " " + ex.getMessage())), null, null);
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			return new Failure(false, 0, "interrupted", null, null);
		}
		return classify(response.statusCode(), response.body());
	}

	private Result classify(int status, String body) {
		JsonNode node;
		try {
			node = json.readTree(body == null ? "" : body);
		}
		catch (RuntimeException ex) {
			node = null;
		}
		if (status == 200 && node != null && node.path("ok").asBoolean(false)) {
			return new Ok(node.path("result"));
		}
		String description = node == null ? "" : node.path("description").asString("");
		String reason = mask("HTTP " + status + (description.isEmpty() ? "" : ": " + description));
		JsonNode parameters = node == null ? null : node.path("parameters");
		if (parameters != null && parameters.path("migrate_to_chat_id").isNumber()) {
			return new Failure(false, status, reason, null, parameters.path("migrate_to_chat_id").asLong());
		}
		if (status == 429) {
			Duration after = parameters != null && parameters.path("retry_after").isNumber()
					? Duration.ofSeconds(parameters.path("retry_after").asLong())
					: null;
			return new Failure(false, status, reason, after, null);
		}
		// 403: the bot was blocked, kicked or never added; 400: the chat does not exist or the request is wrong.
		boolean permanent = status == 403 || status == 400;
		return new Failure(permanent, status, reason, null, null);
	}
}
