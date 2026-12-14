package com.restaurantbooking.api.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.identity.application.AdminBootstrap;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.Restaurants;
import com.restaurantbooking.api.support.TestApi;

/** TC-188: sign-in, refresh, password reset and the administrator bootstrap log no secrets and no email (NFR-004). */
@IntegrationTest
@ExtendWith(OutputCaptureExtension.class)
class LogRedactionIT {

	private static final String NEW_PASSWORD = "an entirely new passphrase";
	private static final String WRONG_PASSWORD = "not the right passphrase";

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	private AdminBootstrap bootstrap;

	@Test
	void secretsAndAddressesStayOutOfTheLogs(CapturedOutput output) throws Exception {
		Restaurants fx = new Restaurants(client, jdbc);
		TestApi api = fx.api();
		TestApi.Session admin = fx.admin();

		// Make the bootstrap create its account again, so its log line is captured.
		jdbc.update("UPDATE users SET email = ? WHERE email = ?", "moved-" + UUID.randomUUID() + "@example.com",
				Restaurants.ADMIN_EMAIL);
		bootstrap.run(new DefaultApplicationArguments());

		TestApi.Session customer = api.register("CUSTOMER");
		TestApi.Session signedIn = api.login(customer.email(), TestApi.PASSWORD);
		client.post().uri("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("email", customer.email(), "password", WRONG_PASSWORD)).exchange().expectStatus()
				.isUnauthorized();
		api.refresh(signedIn.refreshToken()).expectStatus().isOk();
		api.refresh(signedIn.refreshToken()).expectStatus().isOk();

		String link = (String) fx.post(admin, "/api/v1/admin/users/" + customer.userId() + "/password-reset", null)
				.expectStatus().isOk().returnResult(Map.class).getResponseBody().get("resetToken");
		client.post().uri("/api/v1/auth/password-reset").header("X-Forwarded-For", "198.51.100.7")
				.contentType(MediaType.APPLICATION_JSON).body(Map.of("token", link, "password", NEW_PASSWORD))
				.exchange().expectStatus().isNoContent();

		assertThat(output.getAll()).contains("Bootstrap administrator created").contains("Login succeeded")
				.doesNotContain(TestApi.PASSWORD, NEW_PASSWORD, WRONG_PASSWORD, Restaurants.ADMIN_PASSWORD,
						customer.email(), Restaurants.ADMIN_EMAIL, customer.accessToken(), customer.refreshToken(),
						signedIn.accessToken(), signedIn.refreshToken(), link);
	}
}
