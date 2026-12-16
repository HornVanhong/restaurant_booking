package com.restaurantbooking.api.notification;

import java.time.Clock;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

import tools.jackson.databind.json.JsonMapper;

/**
 * Telegram on or off (SPEC-011 §2.1, NFR-016): with a token, alerts are queued and sent; without one, the port does
 * nothing and no call is ever made to Telegram.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(TelegramProperties.class)
class TelegramConfig {

	@Bean
	TelegramClient telegramClient(TelegramProperties properties, JsonMapper json) {
		return new TelegramClient(properties, json);
	}

	@Bean
	PublicWebUrl publicWebUrl(TelegramProperties properties, @Value("${app.public-web-url:}") String url) {
		String trimmed = url == null ? "" : url.strip();
		if (properties.enabled() && !trimmed.matches("^https?://[^\\s/]+(/[^\\s]*)?$")) {
			// A wrong link in every alert would be worse than not starting (SPEC-011 §9.1 #9).
			throw new IllegalStateException(
					"APP_PUBLIC_WEB_URL must be the site's address, such as https://example.com, when "
							+ "APP_TELEGRAM_BOT_TOKEN is set");
		}
		return new PublicWebUrl(trimmed.replaceAll("/+$", ""));
	}

	@Bean
	NotificationPort notificationPort(TelegramProperties properties, NamedParameterJdbcTemplate jdbc, Clock clock,
			PublicWebUrl url) {
		return properties.enabled() ? new TelegramNotifications(jdbc, clock, url.value()) : (id, event) -> {
		};
	}

	/** The site's public address without a trailing slash; empty when Telegram is off and none is set. */
	record PublicWebUrl(String value) {
	}
}
