package com.restaurantbooking.api.identity;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;

import com.restaurantbooking.api.identity.application.AdminBootstrap;
import com.restaurantbooking.api.support.IntegrationTest;
import com.restaurantbooking.api.support.TestApi;

@IntegrationTest
class AdminBootstrapIT {

	@Autowired
	private RestTestClient client;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	private AdminBootstrap bootstrap;

	@Value("${app.auth.bootstrap-admin.email}")
	private String configuredEmail;

	@Value("${app.auth.bootstrap-admin.password}")
	private String password;

	@Test // TC-013
	void createsOneAdministratorFromConfigurationAndIsIdempotent() {
		String email = configuredEmail.strip().toLowerCase();
		String hashBefore = jdbc.queryForObject("SELECT password_hash FROM users WHERE email = ?", String.class, email);

		bootstrap.run(new DefaultApplicationArguments());

		assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE role = 'ADMIN'", Integer.class)).isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT password_hash FROM users WHERE email = ?", String.class, email)).isEqualTo(hashBefore);
		assertThat(new TestApi(client, jdbc).login(configuredEmail, password).role()).isEqualTo("ADMIN");
	}
}
