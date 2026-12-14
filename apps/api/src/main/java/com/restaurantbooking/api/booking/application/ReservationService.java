package com.restaurantbooking.api.booking.application;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.restaurantbooking.api.booking.application.BookingViews.CustomerReservationView;
import com.restaurantbooking.api.booking.domain.CancelledBy;
import com.restaurantbooking.api.booking.domain.ReservationReference;
import com.restaurantbooking.api.booking.domain.ReservationStatus;
import com.restaurantbooking.api.booking.domain.SlotCalculator.Slot;
import com.restaurantbooking.api.booking.domain.TableAllocator;
import com.restaurantbooking.api.booking.domain.TableAllocator.TableInfo;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.NewReservation;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.ReservationRow;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.PageResponse;
import com.restaurantbooking.api.identity.application.ActiveAccount;
import com.restaurantbooking.api.restaurant.application.PublicRestaurantQuery;
import com.restaurantbooking.api.restaurant.domain.BookingSettings;
import com.restaurantbooking.api.restaurant.domain.Restaurant;

/**
 * Customer side of reservations: create (FR-011, NFR-002), read (FR-012) and cancel (FR-013). See SPEC-003 §2.6–2.8.
 * The exclusion constraint on {@code reservations} is what prevents double allocation; this service only picks a
 * table and retries when a concurrent booking took it first.
 */
@Service
public class ReservationService {

	static final int MAX_ATTEMPTS = 5;
	static final int MAX_UPCOMING = 5;
	static final int MAX_NOTES = 500;
	static final Pattern IDEMPOTENCY_KEY = Pattern.compile("^[A-Za-z0-9_-]{1,100}$");

	private static final String EXCLUSION_VIOLATION = "23P01";
	/** Concurrent inserts that conflict under the exclusion constraint may wait on each other (PostgreSQL docs). */
	private static final String DEADLOCK = "40P01";
	private static final String UNIQUE_VIOLATION = "23505";
	private static final Logger log = LoggerFactory.getLogger(ReservationService.class);

	private final PublicRestaurantQuery restaurants;
	private final AvailabilityService availability;
	private final ReservationRepository reservations;
	private final NamedParameterJdbcTemplate jdbc;
	private final TransactionTemplate tx;
	private final Clock clock;
	private final ActiveAccount account;

	ReservationService(PublicRestaurantQuery restaurants, AvailabilityService availability,
			ReservationRepository reservations, NamedParameterJdbcTemplate jdbc, PlatformTransactionManager txManager,
			Clock clock, ActiveAccount account) {
		this.account = account;
		this.restaurants = restaurants;
		this.availability = availability;
		this.reservations = reservations;
		this.jdbc = jdbc;
		this.tx = new TransactionTemplate(txManager);
		this.clock = clock;
	}

	/** {@code partySize} is read as a raw JSON value so {@code "4"} (a string) is rejected, not coerced. */
	public record CreateInput(String startsAt, Object partySize, String notes) {
	}

	public record ReasonInput(String reason) {
	}

	public record Created(CustomerReservationView reservation, boolean replay) {
	}

	private record Request(Instant startsAt, int partySize, String notes) {
	}

	// --- create ---

	public Created create(Actor actor, String slug, CreateInput in, String idempotencyKey) {
		Request request = validate(in, idempotencyKey);
		UUID restaurantId = tx.execute(s -> {
			Restaurant restaurant = restaurants.findPublic(slug);
			AvailabilityService.requirePartySize(restaurant.getBookingSettings(), request.partySize());
			return restaurant.getId();
		});
		String hash = idempotencyKey == null ? null : hash(restaurantId, request);
		if (idempotencyKey != null) {
			Optional<Created> replay = replay(actor, idempotencyKey, hash);
			if (replay.isPresent()) {
				return replay.get();
			}
		}
		for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
			try {
				return tx.execute(s -> attempt(actor, slug, request, idempotencyKey, hash));
			}
			catch (PessimisticLockingFailureException ex) {
				SQLException cause = sqlCause(ex);
				if (cause == null || !DEADLOCK.equals(cause.getSQLState())) {
					throw ex;
				}
				log.info("Booking attempt {} retried after SQLState {}", attempt, DEADLOCK);
				backOff(); // the database aborted this attempt to resolve a deadlock: try again with fresh data
			}
			catch (DataIntegrityViolationException ex) {
				SQLException cause = sqlCause(ex);
				String state = cause == null ? null : cause.getSQLState();
				if (EXCLUSION_VIOLATION.equals(state)) {
					log.info("Booking attempt {} retried after SQLState {}", attempt, EXCLUSION_VIOLATION);
					continue; // a concurrent booking took the table first: choose again with fresh data
				}
				if (UNIQUE_VIOLATION.equals(state) && cause.getMessage().contains("reservations_customer_idempotency_key")) {
					return replay(actor, idempotencyKey, hash).orElseThrow(() -> ex);
				}
				if (UNIQUE_VIOLATION.equals(state) && cause.getMessage().contains("reservations_reference_key")) {
					continue; // reference collision: a new reference is drawn on the next attempt
				}
				throw ex;
			}
		}
		throw slotUnavailable();
	}

	/** One booking attempt in one transaction (SPEC-003 §2.6 step 4). */
	private Created attempt(Actor actor, String slug, Request request, String key, String hash) {
		Instant now = clock.instant();
		// Serialises this customer's own bookings, so the per-customer rules below see each other's results.
		account.lock(actor.userId());
		var guest = jdbc.queryForMap("SELECT display_name, phone FROM users WHERE id = :id",
				new MapSqlParameterSource("id", actor.userId()));
		if (key != null) {
			// A concurrent request with the same key may have committed while this one waited for the lock.
			Optional<ReservationRow> existing = reservations.findByIdempotencyKey(actor.userId(), key);
			if (existing.isPresent()) {
				return replayOf(existing.get(), hash);
			}
		}
		Restaurant restaurant = restaurants.findPublic(slug);
		BookingSettings settings = restaurant.getBookingSettings();
		ZoneId zone = ZoneId.of(restaurant.getTimeZone());
		LocalDate date = LocalDate.ofInstant(request.startsAt(), zone);
		boolean offered = availability.candidates(restaurant, date, now).stream().map(Slot::startsAt)
				.anyMatch(request.startsAt()::equals);
		if (!offered) {
			throw new ApiException(ErrorCode.SLOT_NOT_OFFERED,
					"This start time is not offered: the restaurant may be closed, the time may be too soon, too far "
							+ "ahead or not on the booking grid.");
		}
		Instant start = request.startsAt();
		Instant end = start.plus(Duration.ofMinutes(settings.durationMinutes()));
		Instant blockedUntil = end.plus(Duration.ofMinutes(settings.bufferMinutes()));
		if (reservations.customerOverlaps(actor.userId(), restaurant.getId(), start, end)) {
			throw new ApiException(ErrorCode.OVERLAPPING_RESERVATION,
					"You already have a reservation at this restaurant at an overlapping time.");
		}
		if (reservations.countUpcoming(actor.userId(), now) >= MAX_UPCOMING) {
			throw new ApiException(ErrorCode.RESERVATION_LIMIT_REACHED,
					"You can hold at most " + MAX_UPCOMING + " upcoming reservations.");
		}
		List<TableInfo> tables = availability.tableInfos(restaurant);
		TableInfo table = TableAllocator.choose(tables, request.partySize(), start, blockedUntil,
				reservations.blocks(restaurant.getId(), start, blockedUntil)).orElseThrow(ReservationService::slotUnavailable);
		UUID id = UUID.randomUUID();
		reservations.insert(new NewReservation(id, ReservationReference.next(), restaurant.getId(), table.id(),
				actor.userId(), request.partySize(), start, end, blockedUntil, restaurant.getTimeZone(),
				(String) guest.get("display_name"), (String) guest.get("phone"), request.notes(), key, hash, now));
		return new Created(
				CustomerReservationView.of(reservations.findForCustomer(actor.userId(), id, false).orElseThrow(), now),
				false);
	}

	private Optional<Created> replay(Actor actor, String key, String hash) {
		return tx.execute(s -> reservations.findByIdempotencyKey(actor.userId(), key).map(e -> replayOf(e, hash)));
	}

	private Created replayOf(ReservationRow existing, String hash) {
		if (!existing.requestHash().equals(hash)) {
			throw new ApiException(ErrorCode.IDEMPOTENCY_KEY_REUSED,
					"This Idempotency-Key was already used for a different reservation request.");
		}
		return new Created(CustomerReservationView.of(existing, clock.instant()), true);
	}

	private static Request validate(CreateInput in, String key) {
		List<FieldError> errors = new ArrayList<>();
		if (key != null && !IDEMPOTENCY_KEY.matcher(key).matches()) {
			errors.add(new FieldError("Idempotency-Key", "must be 1 to 100 characters from A-Z, a-z, 0-9, _ and -"));
		}
		if (in == null) {
			errors.add(new FieldError("startsAt", "is required"));
			throw ApiException.validation(errors);
		}
		Instant startsAt = null;
		if (in.startsAt() == null) {
			errors.add(new FieldError("startsAt", "is required"));
		}
		else {
			try {
				OffsetDateTime parsed = OffsetDateTime.parse(in.startsAt(), DateTimeFormatter.ISO_OFFSET_DATE_TIME);
				if (parsed.getSecond() != 0 || parsed.getNano() != 0) {
					errors.add(new FieldError("startsAt", "must not have seconds"));
				}
				else {
					startsAt = parsed.toInstant();
				}
			}
			catch (DateTimeParseException ex) {
				errors.add(new FieldError("startsAt", "must be an ISO-8601 date-time with an offset, e.g. 2027-01-15T11:00:00Z"));
			}
		}
		int partySize = 0;
		if (in.partySize() instanceof Integer n && n >= 1 && n <= BookingSettings.MAX_PARTY_SIZE) {
			partySize = n;
		}
		else {
			errors.add(new FieldError("partySize", "must be an integer from 1 to " + BookingSettings.MAX_PARTY_SIZE));
		}
		String notes = in.notes() == null || in.notes().isBlank() ? null : in.notes().strip();
		if (notes != null && notes.codePointCount(0, notes.length()) > MAX_NOTES) {
			errors.add(new FieldError("notes", "must be at most " + MAX_NOTES + " characters"));
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		return new Request(startsAt, partySize, notes);
	}

	private static String hash(UUID restaurantId, Request r) {
		String canonical = restaurantId + "|" + r.startsAt() + "|" + r.partySize() + "|"
				+ (r.notes() == null ? "" : r.notes());
		try {
			return HexFormat.of().formatHex(
					MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8)));
		}
		catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException(ex);
		}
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

	private static ApiException slotUnavailable() {
		return new ApiException(ErrorCode.SLOT_UNAVAILABLE,
				"No table is free for this party at this time. Choose another time.");
	}

	// --- read (FR-012) ---

	@Transactional(readOnly = true)
	public PageResponse<CustomerReservationView> list(Actor actor, boolean upcoming, int page, int size) {
		Instant now = clock.instant();
		ReservationRepository.Page result = reservations.pageForCustomer(actor.userId(), upcoming, now, page, size);
		return PageResponse.of(result.rows().stream().map(r -> CustomerReservationView.of(r, now)).toList(), page, size,
				result.total());
	}

	@Transactional(readOnly = true)
	public CustomerReservationView get(Actor actor, UUID id) {
		return CustomerReservationView.of(
				reservations.findForCustomer(actor.userId(), id, false).orElseThrow(ApiException::notFound),
				clock.instant());
	}

	// --- cancel (FR-013, D-006) ---

	@Transactional
	public CustomerReservationView cancel(Actor actor, UUID id, ReasonInput in) {
		String reason = in == null || in.reason() == null || in.reason().isBlank() ? null : in.reason().strip();
		if (reason != null && reason.length() > 500) {
			throw ApiException.validation(List.of(new FieldError("reason", "must be at most 500 characters")));
		}
		Instant now = clock.instant();
		ReservationRow row = reservations.findForCustomer(actor.userId(), id, true).orElseThrow(ApiException::notFound);
		if (row.status() == ReservationStatus.CANCELLED) {
			return CustomerReservationView.of(row, now); // D-006: repeat is a no-op
		}
		if (row.status() != ReservationStatus.CONFIRMED) {
			throw new ApiException(ErrorCode.INVALID_STATUS_TRANSITION,
					"A reservation in status " + row.status() + " cannot be cancelled.");
		}
		Instant deadline = row.startsAt().minus(Duration.ofMinutes(row.cancelCutoffMinutes()));
		if (now.isAfter(deadline)) {
			throw new ApiException(ErrorCode.CANCELLATION_WINDOW_PASSED,
					"This reservation can no longer be cancelled online. Please contact the restaurant.");
		}
		reservations.changeStatus(id, ReservationStatus.CANCELLED, CancelledBy.CUSTOMER, reason, now, actor.userId());
		return CustomerReservationView.of(reservations.findForCustomer(actor.userId(), id, false).orElseThrow(), now);
	}
}
