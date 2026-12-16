package com.restaurantbooking.api.retention;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Daily removal of data that is past its retention period (FR-031, FR-032, NFR-016; SPEC-008 §2.4, SPEC-011 §2.2). Running it twice changes
 * nothing, and a missed or interrupted run is made up by the next one.
 */
@Component
public class RetentionJob {

	private static final Logger log = LoggerFactory.getLogger(RetentionJob.class);

	private final JdbcTemplate jdbc;

	RetentionJob(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public record Result(int reservations, int auditEvents, int notifications, int linkCodes) {
	}

	/** 19:30 UTC is 02:30 in Cambodia. */
	@Scheduled(cron = "${app.retention.cron:0 30 19 * * *}", zone = "UTC")
	public Result run() {
		// Guest details 12 months after the visit. What statistics use (date, size, table, status) stays.
		int reservations = jdbc.update("""
				UPDATE reservations SET guest_name = 'Deleted guest', guest_phone = NULL, notes = NULL,
				       cancellation_reason = NULL, idempotency_key = NULL, request_hash = NULL, updated_at = now(),
				       version = version + 1
				WHERE ends_at < now() - interval '12 months'
				  AND (guest_name <> 'Deleted guest' OR guest_phone IS NOT NULL OR notes IS NOT NULL
				       OR cancellation_reason IS NOT NULL OR idempotency_key IS NOT NULL)
				""");
		// The V6 trigger refuses to delete anything younger.
		int events = jdbc.update("DELETE FROM audit_events WHERE occurred_at < now() - interval '2 years'");
		// Alert records after 30 days (NFR-016); link codes a day after they expired (SPEC-011 §2.2).
		int notifications = jdbc.update("DELETE FROM notifications WHERE created_at < now() - interval '30 days'");
		int codes = jdbc.update("DELETE FROM telegram_link_codes WHERE expires_at < now() - interval '1 day'");
		log.info("Retention: {} reservations anonymised, {} audit events, {} alert records and {} link codes removed",
				reservations, events, notifications, codes);
		return new Result(reservations, events, notifications, codes);
	}
}
