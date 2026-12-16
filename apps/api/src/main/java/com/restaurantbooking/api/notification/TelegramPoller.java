package com.restaurantbooking.api.notification;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;

import javax.sql.DataSource;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Component;

import com.restaurantbooking.api.notification.TelegramClient.Failure;
import com.restaurantbooking.api.notification.TelegramClient.Ok;
import com.restaurantbooking.api.notification.TelegramClient.Result;
import com.restaurantbooking.api.notification.TelegramClient.Update;
import com.restaurantbooking.api.notification.TelegramLinkService.Reply;

/**
 * Long-polls Telegram for link codes (FR-Q-014 (a); SPEC-011 §2.3). One thread; with several API instances a
 * PostgreSQL advisory lock lets only one of them poll (§9.1 #8). Off when there is no bot token.
 */
@Component
public class TelegramPoller implements SmartLifecycle {

	private static final Logger log = LoggerFactory.getLogger(TelegramPoller.class);
	/** Arbitrary, fixed: "Telegram poller". */
	static final long LOCK_KEY = 0x54_47_50_4F_4C_4CL;
	private static final Duration GET_ME_RETRY = Duration.ofMinutes(1);
	private static final Duration LOCK_RETRY = Duration.ofSeconds(30);

	private final TelegramProperties properties;
	private final TelegramClient client;
	private final TelegramLinkService links;
	private final TelegramBot bot;
	private final DataSource dataSource;

	private volatile boolean running;
	private Thread thread;
	private Connection lockConnection;
	private Instant lastWarning = Instant.EPOCH;

	TelegramPoller(TelegramProperties properties, TelegramClient client, TelegramLinkService links, TelegramBot bot,
			DataSource dataSource) {
		this.properties = properties;
		this.client = client;
		this.links = links;
		this.bot = bot;
		this.dataSource = dataSource;
	}

	@Override
	public synchronized void start() {
		if (!properties.enabled() || running) {
			return;
		}
		running = true;
		thread = Thread.ofPlatform().name("telegram-poller").daemon(true).start(this::loop);
	}

	@Override
	public synchronized void stop() {
		running = false;
		if (thread != null) {
			thread.interrupt();
			try {
				// Its lock is released on the way out, so a restart can take it over at once.
				thread.join(Duration.ofSeconds(10));
			}
			catch (InterruptedException ex) {
				Thread.currentThread().interrupt();
			}
			thread = null;
		}
	}

	@Override
	public boolean isRunning() {
		return running;
	}

	private void loop() {
		try {
			while (running) {
				try {
					if (bot.username() == null && !learnUsername()) {
						pause(GET_ME_RETRY);
					}
					else if (!holdLock()) {
						pause(LOCK_RETRY);
					}
					else {
						pollOnce();
					}
				}
				catch (RuntimeException ex) {
					warn("Telegram polling failed: " + client.mask(ex.getClass().getSimpleName() + " " + ex.getMessage()));
					pause(properties.pollErrorPause());
				}
			}
		}
		finally {
			releaseLock();
		}
	}

	private boolean learnUsername() {
		Result result = client.getMe();
		if (result instanceof Ok ok && ok.result().path("username").isString()) {
			bot.setUsername(ok.result().path("username").asString());
			log.info("Telegram alerts on for bot @{}", bot.username());
			return true;
		}
		warn("Telegram getMe failed: " + (result instanceof Failure f ? f.reason() : "no username"));
		return false;
	}

	private void pollOnce() {
		Result result = client.getUpdates(links.offset(), properties.pollTimeout());
		if (result instanceof Failure f) {
			// 409: another poller or a webhook uses this bot.
			warn("Telegram getUpdates failed: " + f.reason());
			pause(properties.pollErrorPause());
			return;
		}
		for (Update update : TelegramClient.updates(((Ok) result).result())) {
			Reply reply;
			try {
				reply = links.handle(update);
			}
			catch (RuntimeException ex) {
				log.warn("Telegram update {} skipped: {}", update.updateId(), client.mask(ex.getClass().getSimpleName()));
				links.skip(update.updateId());
				continue;
			}
			if (reply != null) {
				deliver(reply);
			}
		}
	}

	/** One try; a greeting whose picture Telegram cannot fetch goes out as text (SPEC-012 §2.4). */
	private void deliver(Reply reply) {
		if (reply.photoUrl() != null) {
			Result photo = client.sendPhoto(reply.chatId(), reply.photoUrl(), reply.text(), reply.keyboard());
			if (!(photo instanceof Failure f)) {
				return;
			}
			if (f.status() == 403 || f.status() == 429) {
				log.warn("Telegram reply not delivered: {}", f.reason());
				return;
			}
			log.info("Telegram greeting picture not sent ({}); sending text", f.reason());
		}
		if (client.sendMessage(reply.chatId(), reply.text(), reply.keyboard(), reply.html()) instanceof Failure f) {
			log.warn("Telegram reply not delivered: {}", f.reason());
		}
	}

	/** A session-level advisory lock on a connection kept for as long as this instance polls. */
	private boolean holdLock() {
		try {
			if (lockConnection != null && lockConnection.isValid(2)) {
				return true;
			}
			releaseLock();
			Connection connection = dataSource.getConnection();
			try (PreparedStatement statement = connection.prepareStatement("SELECT pg_try_advisory_lock(?)")) {
				statement.setLong(1, LOCK_KEY);
				try (ResultSet rs = statement.executeQuery()) {
					if (rs.next() && rs.getBoolean(1)) {
						lockConnection = connection;
						return true;
					}
				}
			}
			connection.close();
			return false;
		}
		catch (SQLException ex) {
			warn("Telegram poller lock failed: " + ex.getSQLState());
			return false;
		}
	}

	private void releaseLock() {
		if (lockConnection != null) {
			// The pool keeps the physical connection, and with it a session lock, so unlock before returning it.
			Connection connection = lockConnection;
			try (connection; PreparedStatement statement = connection.prepareStatement("SELECT pg_advisory_unlock(?)")) {
				statement.setLong(1, LOCK_KEY);
				statement.execute();
			}
			catch (SQLException ex) {
				// A broken connection has lost its lock already.
			}
			lockConnection = null;
		}
	}

	/** At most one warning a minute, so an outage does not flood the log (SPEC-011 §5). */
	private void warn(String message) {
		Instant now = Instant.now();
		if (now.isAfter(lastWarning.plus(Duration.ofMinutes(1)))) {
			lastWarning = now;
			log.warn(message);
		}
	}

	private void pause(Duration duration) {
		try {
			Thread.sleep(duration);
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			running = false;
		}
	}
}
