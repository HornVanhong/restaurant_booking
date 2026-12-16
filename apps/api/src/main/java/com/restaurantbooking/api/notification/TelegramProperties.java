package com.restaurantbooking.api.notification;

import java.net.URI;
import java.time.Duration;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * {@code app.telegram} (SPEC-011 §2.1). The bot token comes only from the environment; an empty token switches the
 * channel off (NFR-016).
 */
@ConfigurationProperties("app.telegram")
public record TelegramProperties(String botToken, @DefaultValue("https://api.telegram.org") URI apiBaseUrl,
		@DefaultValue({ "1m", "5m", "10m", "15m" }) List<Duration> retryDelays,
		@DefaultValue("2s") Duration sendInterval, @DefaultValue("2m") Duration lease,
		@DefaultValue("5s") Duration connectTimeout, @DefaultValue("10s") Duration readTimeout,
		@DefaultValue("25s") Duration pollTimeout, @DefaultValue("5s") Duration pollErrorPause) {

	public boolean enabled() {
		return botToken != null && !botToken.isBlank();
	}

	/** Tries in all: the first, then one after each delay. */
	public int maxAttempts() {
		return retryDelays.size() + 1;
	}

	@Override
	public String toString() {
		return "TelegramProperties[enabled=" + enabled() + ", apiBaseUrl=" + apiBaseUrl + "]"; // never the token
	}
}
