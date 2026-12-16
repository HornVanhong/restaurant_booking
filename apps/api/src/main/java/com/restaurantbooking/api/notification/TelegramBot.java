package com.restaurantbooking.api.notification;

import java.util.concurrent.atomic.AtomicReference;

import org.springframework.stereotype.Component;

/** The bot's username, learned from {@code getMe}; null until that succeeds (SPEC-011 §2.1). */
@Component
public class TelegramBot {

	private final AtomicReference<String> username = new AtomicReference<>();

	public String username() {
		return username.get();
	}

	void setUsername(String value) {
		username.set(value);
	}
}
