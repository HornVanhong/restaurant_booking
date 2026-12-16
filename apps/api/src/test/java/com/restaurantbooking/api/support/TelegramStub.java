package com.restaurantbooking.api.support;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.BooleanSupplier;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * A stand-in for the Telegram Bot API inside the test JVM (SPEC-011 §6), shared by every test of the run. It records
 * each call, holds updates for {@code getUpdates}, and answers {@code sendMessage} per chat from a script (an error,
 * a delay, or OK by default). Tests use their own random chat ids, so they never see each other's calls.
 */
public final class TelegramStub {

	public static final String BOT = "test_alert_bot";

	/** One scripted answer; {@code delay} longer than the client's timeout means "never answers". */
	public record Answer(int status, String body, Duration delay) {

		public static Answer ok() {
			return new Answer(200, "{\"ok\":true,\"result\":{\"message_id\":1}}", Duration.ZERO);
		}

		public static Answer error(int status, String description) {
			return new Answer(status, "{\"ok\":false,\"error_code\":" + status + ",\"description\":\"" + description
					+ "\"}", Duration.ZERO);
		}

		public static Answer error(int status, String description, String parameters) {
			return new Answer(status, "{\"ok\":false,\"error_code\":" + status + ",\"description\":\"" + description
					+ "\",\"parameters\":" + parameters + "}", Duration.ZERO);
		}

		public static Answer silent() {
			return new Answer(200, "{\"ok\":true,\"result\":{}}", Duration.ofSeconds(3));
		}
	}

	public record Call(Instant at, String token, String method, JsonNode body) {
	}

	private static volatile TelegramStub instance;

	private final HttpServer server;
	private final JsonMapper json = JsonMapper.builder().build();
	private final List<Call> calls = new CopyOnWriteArrayList<>();
	private final Map<Long, Deque<Answer>> scripts = new ConcurrentHashMap<>();
	private final List<String> updates = new ArrayList<>();
	private final AtomicLong nextUpdateId = new AtomicLong(1000);
	private final Deque<Answer> getUpdatesErrors = new ArrayDeque<>();

	private TelegramStub() throws IOException {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.setExecutor(Executors.newCachedThreadPool());
		server.createContext("/", this::handle);
		server.start();
	}

	public static TelegramStub get() {
		if (instance == null) {
			synchronized (TelegramStub.class) {
				if (instance == null) {
					try {
						instance = new TelegramStub();
					}
					catch (IOException ex) {
						throw new IllegalStateException(ex);
					}
				}
			}
		}
		return instance;
	}

	public String baseUrl() {
		return "http://127.0.0.1:" + server.getAddress().getPort();
	}

	/** A chat id no other test uses. Negative ids are groups in Telegram. */
	public static long newChatId(boolean group) {
		long id = ThreadLocalRandom.current().nextLong(1_000_000_000L, 9_000_000_000L);
		return group ? -id : id;
	}

	/** The next answers to {@code sendMessage} for a chat, in order; after them, OK. */
	public void script(long chatId, Answer... answers) {
		scripts.computeIfAbsent(chatId, k -> new ArrayDeque<>()).addAll(List.of(answers));
	}

	public synchronized void failNextGetUpdates(Answer answer) {
		getUpdatesErrors.add(answer);
	}

	/** A text message as Telegram delivers it; returns its update id. */
	public long message(long chatId, String chatType, String title, String text) {
		return message(chatId, chatType, title, text, null);
	}

	/** As {@link #message(long, String, String, String)}, from a sender whose Telegram language is {@code language}. */
	public long message(long chatId, String chatType, String title, String text, String language) {
		long id = nextUpdateId.getAndIncrement();
		Map<String, Object> chat = title == null ? Map.of("id", chatId, "type", chatType)
				: Map.of("id", chatId, "type", chatType, "title", title);
		Map<String, Object> from = language == null ? Map.of("id", 42, "is_bot", false, "first_name", "Dara")
				: Map.of("id", 42, "is_bot", false, "first_name", "Dara", "language_code", language);
		push(json.writeValueAsString(Map.of("update_id", id,
				"message", Map.of("message_id", 1, "date", 0, "chat", chat, "from", from, "text", text))));
		return id;
	}

	/** Any update, such as an edited message; returns its update id. */
	public long raw(String kind, Map<String, Object> content) {
		long id = nextUpdateId.getAndIncrement();
		push(json.writeValueAsString(Map.of("update_id", id, kind, content)));
		return id;
	}

	private synchronized void push(String update) {
		updates.add(update);
		notifyAll();
	}

	public List<Call> calls() {
		return List.copyOf(calls);
	}

	/** Texts (or photo captions) sent to a chat, oldest first. */
	public List<String> sentTo(long chatId) {
		return sendCallsTo(chatId).stream()
				.map(c -> c.body().has("caption") ? c.body().path("caption").asString() : c.body().path("text").asString())
				.toList();
	}

	/** {@code sendMessage} and {@code sendPhoto} calls to a chat, oldest first. */
	public List<Call> sendCallsTo(long chatId) {
		return calls.stream().filter(c -> c.method().equals("sendMessage") || c.method().equals("sendPhoto"))
				.filter(c -> c.body().path("chat_id").asLong() == chatId).toList();
	}

	/** Waits up to 15 s for a condition the background threads make true. */
	public static void await(BooleanSupplier condition) {
		Instant end = Instant.now().plusSeconds(15);
		while (!condition.getAsBoolean()) {
			if (Instant.now().isAfter(end)) {
				throw new AssertionError("condition not met within 15 s");
			}
			try {
				Thread.sleep(50);
			}
			catch (InterruptedException ex) {
				Thread.currentThread().interrupt();
				throw new AssertionError(ex);
			}
		}
	}

	private void handle(HttpExchange exchange) throws IOException {
		String path = exchange.getRequestURI().getPath(); // /bot<token>/<method>
		String[] parts = path.split("/");
		String token = parts.length > 1 && parts[1].startsWith("bot") ? parts[1].substring(3) : "";
		String method = parts.length > 2 ? parts[2] : "";
		JsonNode body = json.readTree(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
		calls.add(new Call(Instant.now(), token, method, body));
		Answer answer = switch (method) {
			case "getMe" -> new Answer(200,
					"{\"ok\":true,\"result\":{\"id\":1,\"is_bot\":true,\"username\":\"" + BOT + "\"}}", Duration.ZERO);
			case "getUpdates" -> getUpdates(body.path("offset").asLong(), body.path("timeout").asLong());
			case "sendMessage", "sendPhoto" -> {
				Deque<Answer> script = scripts.get(body.path("chat_id").asLong());
				Answer next = script == null ? null : script.poll();
				yield next == null ? Answer.ok() : next;
			}
			default -> Answer.error(404, "Not Found");
		};
		if (!answer.delay().isZero()) {
			try {
				Thread.sleep(answer.delay());
			}
			catch (InterruptedException ex) {
				Thread.currentThread().interrupt();
			}
		}
		byte[] bytes = answer.body().getBytes(StandardCharsets.UTF_8);
		exchange.getResponseHeaders().add("Content-Type", "application/json");
		try {
			exchange.sendResponseHeaders(answer.status(), bytes.length);
			try (OutputStream out = exchange.getResponseBody()) {
				out.write(bytes);
			}
		}
		catch (IOException ex) {
			// the client gave up waiting
		}
	}

	private synchronized Answer getUpdates(long offset, long timeoutSeconds) {
		Answer error = getUpdatesErrors.poll();
		if (error != null) {
			return error;
		}
		Instant end = Instant.now().plusSeconds(Math.min(Math.max(timeoutSeconds, 0), 1));
		while (true) {
			List<String> due = new ArrayList<>();
			for (String update : updates) {
				if (json.readTree(update).path("update_id").asLong() >= offset) {
					due.add(update);
				}
			}
			long left = Duration.between(Instant.now(), end).toMillis();
			if (!due.isEmpty() || left <= 0) {
				return new Answer(200, "{\"ok\":true,\"result\":[" + String.join(",", due) + "]}", Duration.ZERO);
			}
			try {
				wait(left);
			}
			catch (InterruptedException ex) {
				Thread.currentThread().interrupt();
				return new Answer(200, "{\"ok\":true,\"result\":[]}", Duration.ZERO);
			}
		}
	}
}
