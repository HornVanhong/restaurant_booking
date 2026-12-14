package com.restaurantbooking.api.identity.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

class FixedWindowRateLimiterTest { // TC-008 (window logic)

	private final MutableClock clock = new MutableClock(Instant.parse("2026-12-14T00:00:00Z"));
	private final FixedWindowRateLimiter limiter = new FixedWindowRateLimiter(5, Duration.ofSeconds(60), clock);

	@Test
	void allowsLimitThenBlocksWithRetryAfter() {
		for (int i = 0; i < 5; i++) {
			assertThat(limiter.tryAcquire("ip|a@b.co")).isEmpty();
		}
		clock.advance(Duration.ofSeconds(20));
		assertThat(limiter.tryAcquire("ip|a@b.co")).hasValue(40);
	}

	@Test
	void keysAreIndependentAndWindowResets() {
		for (int i = 0; i < 6; i++) {
			limiter.tryAcquire("ip|a@b.co");
		}
		assertThat(limiter.tryAcquire("ip|other@b.co")).isEmpty();

		clock.advance(Duration.ofSeconds(60));
		assertThat(limiter.tryAcquire("ip|a@b.co")).isEmpty();
	}

	private static final class MutableClock extends Clock {
		private Instant now;

		MutableClock(Instant now) {
			this.now = now;
		}

		void advance(Duration d) {
			now = now.plus(d);
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return now;
		}
	}
}
