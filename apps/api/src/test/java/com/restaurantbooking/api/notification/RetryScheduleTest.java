package com.restaurantbooking.api.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.ConfigurationPropertySources;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;

/** TC-240 (NFR-016): the production schedule makes 5 tries over at least 30 minutes. */
class RetryScheduleTest {

	private static void fiveTriesOverThirtyMinutes(TelegramProperties p) {
		assertThat(p.maxAttempts()).isEqualTo(5);
		Duration span = p.retryDelays().stream().reduce(Duration.ZERO, Duration::plus);
		assertThat(span).isGreaterThanOrEqualTo(Duration.ofMinutes(30));
		assertThat(p.retryDelays()).containsExactly(Duration.ofMinutes(1), Duration.ofMinutes(5),
				Duration.ofMinutes(10), Duration.ofMinutes(15));
	}

	@Test
	void theDefaultsMakeFiveTriesOverThirtyOneMinutes() {
		TelegramProperties p = new Binder(new MapConfigurationPropertySource(Map.of()))
				.bindOrCreate("app.telegram", TelegramProperties.class);
		fiveTriesOverThirtyMinutes(p);
		assertThat(p.enabled()).isFalse();
	}

	@Test
	void applicationYamlKeepsThatSchedule() throws IOException {
		List<PropertySource<?>> yaml = new YamlPropertySourceLoader().load("application",
				new ClassPathResource("application.yaml"));
		TelegramProperties p = new Binder(ConfigurationPropertySources.from(yaml))
				.bindOrCreate("app.telegram", TelegramProperties.class);
		fiveTriesOverThirtyMinutes(p);
		assertThat(p.toString()).doesNotContain("botToken");
	}
}
