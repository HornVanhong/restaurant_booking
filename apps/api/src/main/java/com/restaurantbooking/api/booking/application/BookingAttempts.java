package com.restaurantbooking.api.booking.application;

import java.sql.SQLException;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ErrorCode;

/**
 * The retry loop shared by online bookings (FR-011) and owner bookings (FR-034), so the concurrency handling exists
 * once (SPEC-003 §2.6, SPEC-010 §2.2 step 4). The exclusion constraint on {@code reservations} prevents double
 * allocation; each attempt runs in its own transaction and is repeated when a concurrent booking took the table
 * first ({@code 23P01}), when the database aborted it to resolve a deadlock ({@code 40P01}), or when a new
 * reference collided.
 */
@Component
class BookingAttempts {

	static final int MAX_ATTEMPTS = 5;

	private static final String EXCLUSION_VIOLATION = "23P01";
	/** Concurrent inserts that conflict under the exclusion constraint may wait on each other (PostgreSQL docs). */
	private static final String DEADLOCK = "40P01";
	private static final String UNIQUE_VIOLATION = "23505";
	private static final Logger log = LoggerFactory.getLogger(BookingAttempts.class);

	private final TransactionTemplate tx;

	BookingAttempts(PlatformTransactionManager txManager) {
		this.tx = new TransactionTemplate(txManager);
	}

	/**
	 * @param attempt one booking attempt; it runs in a new transaction each time
	 * @param onUniqueViolation given the database message of any other unique violation (an idempotency key), the
	 * result to return instead, or empty to rethrow
	 */
	<T> T run(Supplier<T> attempt, Function<String, Optional<T>> onUniqueViolation) {
		for (int n = 1; n <= MAX_ATTEMPTS; n++) {
			try {
				return tx.execute(s -> attempt.get());
			}
			catch (PessimisticLockingFailureException ex) {
				SQLException cause = sqlCause(ex);
				if (cause == null || !DEADLOCK.equals(cause.getSQLState())) {
					throw ex;
				}
				log.info("Booking attempt {} retried after SQLState {}", n, DEADLOCK);
				backOff(); // the database aborted this attempt to resolve a deadlock: try again with fresh data
			}
			catch (DataIntegrityViolationException ex) {
				SQLException cause = sqlCause(ex);
				String state = cause == null ? null : cause.getSQLState();
				if (EXCLUSION_VIOLATION.equals(state)) {
					log.info("Booking attempt {} retried after SQLState {}", n, EXCLUSION_VIOLATION);
					continue; // a concurrent booking took the table first: choose again with fresh data
				}
				if (UNIQUE_VIOLATION.equals(state) && cause.getMessage().contains("reservations_reference_key")) {
					continue; // reference collision: a new reference is drawn on the next attempt
				}
				if (UNIQUE_VIOLATION.equals(state)) {
					Optional<T> instead = onUniqueViolation.apply(cause.getMessage());
					if (instead.isPresent()) {
						return instead.get();
					}
				}
				throw ex;
			}
		}
		throw slotUnavailable();
	}

	static ApiException slotUnavailable() {
		return new ApiException(ErrorCode.SLOT_UNAVAILABLE,
				"No table is free for this party at this time. Choose another time.");
	}

	private static void backOff() {
		try {
			Thread.sleep(ThreadLocalRandom.current().nextLong(5, 50));
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw slotUnavailable();
		}
	}

	private static SQLException sqlCause(Throwable ex) {
		return NestedExceptionUtils.getMostSpecificCause(ex) instanceof SQLException sql ? sql : null;
	}
}
