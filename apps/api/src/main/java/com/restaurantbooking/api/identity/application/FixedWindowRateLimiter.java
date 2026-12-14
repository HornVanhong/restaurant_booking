package com.restaurantbooking.api.identity.application;

import java.time.Clock;
import java.time.Duration;
import java.util.OptionalLong;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory fixed-window limiter, per API instance (SPEC-001 §2.8). A shared store is needed before running more
 * than one instance.
 */
public final class FixedWindowRateLimiter {

	private static final int PURGE_THRESHOLD = 10_000;

	private final int limit;
	private final long windowMillis;
	private final Clock clock;
	private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

	public FixedWindowRateLimiter(int limit, Duration window, Clock clock) {
		this.limit = limit;
		this.windowMillis = window.toMillis();
		this.clock = clock;
	}

	/** Counts one attempt. Returns empty when allowed, otherwise the seconds until the window resets. */
	public OptionalLong tryAcquire(String key) {
		long now = clock.millis();
		if (windows.size() > PURGE_THRESHOLD) {
			windows.values().removeIf(w -> now - w.start() >= windowMillis);
		}
		Window window = windows.compute(key, (k, old) -> old == null || now - old.start() >= windowMillis
				? new Window(now, 1)
				: new Window(old.start(), old.count() + 1));
		if (window.count() <= limit) {
			return OptionalLong.empty();
		}
		long remainingMillis = window.start() + windowMillis - now;
		return OptionalLong.of(Math.max(1, (remainingMillis + 999) / 1000));
	}

	private record Window(long start, int count) {
	}
}
