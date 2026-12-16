package com.restaurantbooking.api;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

import com.restaurantbooking.api.support.TelegramStub;

@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

	@Bean
	@ServiceConnection
	PostgreSQLContainer postgresContainer() {
		return new PostgreSQLContainer(DockerImageName.parse("postgres:18-alpine"));
	}

	/** Telegram calls go to the in-JVM stub (SPEC-011 §6), never to the real service. */
	@Bean
	DynamicPropertyRegistrar telegramStub() {
		return registry -> registry.add("app.telegram.api-base-url", () -> TelegramStub.get().baseUrl());
	}

}
