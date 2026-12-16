package com.restaurantbooking.api.booking.application;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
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
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.booking.application.BookingViews.OwnerReservationView;
import com.restaurantbooking.api.booking.domain.OwnerBookingRules;
import com.restaurantbooking.api.booking.domain.ReservationReference;
import com.restaurantbooking.api.booking.domain.ReservationSource;
import com.restaurantbooking.api.booking.domain.TableAllocator;
import com.restaurantbooking.api.booking.domain.TableAllocator.TableInfo;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.NewReservation;
import com.restaurantbooking.api.booking.infrastructure.ReservationRepository.ReservationRow;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.identity.api.AuthDtos;
import com.restaurantbooking.api.restaurant.application.RestaurantAccess;
import com.restaurantbooking.api.restaurant.domain.BookingSettings;
import com.restaurantbooking.api.restaurant.domain.Restaurant;
import com.restaurantbooking.api.restaurant.domain.RestaurantStatus;

/**
 * Phone and walk-in bookings entered by the owner (FR-034, SPEC-010 §2.2). The guest has no account. The table is
 * allocated under the same exclusion constraint and retry loop as online bookings ({@link BookingAttempts}), so an
 * owner booking and an online booking can never take the same table for overlapping periods (NFR-002).
 */
@Service
public class OwnerBookingService {

	static final int MAX_NAME = 100;
	private static final Pattern PHONE = Pattern.compile(AuthDtos.PHONE_REGEX);

	private final RestaurantAccess access;
	private final AvailabilityService availability;
	private final ReservationRepository reservations;
	private final BookingAttempts attempts;
	private final AuditLog audit;
	private final TransactionTemplate tx;
	private final Clock clock;

	OwnerBookingService(RestaurantAccess access, AvailabilityService availability, ReservationRepository reservations,
			BookingAttempts attempts, AuditLog audit, PlatformTransactionManager txManager, Clock clock) {
		this.access = access;
		this.availability = availability;
		this.reservations = reservations;
		this.attempts = attempts;
		this.audit = audit;
		this.tx = new TransactionTemplate(txManager);
		this.clock = clock;
	}

	/** {@code partySize} is read as a raw JSON value so {@code "4"} (a string) is rejected, not coerced. */
	public record OwnerBookingInput(String source, String guestName, String guestPhone, String startsAt,
			Object partySize, String notes, String tableId) {
	}

	public record Created(OwnerReservationView reservation, boolean replay) {
	}

	private record Request(ReservationSource source, String guestName, String guestPhone, Instant startsAt,
			int partySize, String notes, UUID tableId) {
	}

	public Created create(Actor actor, UUID restaurantId, OwnerBookingInput in, String idempotencyKey) {
		// Tenant check before anything else (NFR-001): a restaurant the caller does not own is simply not found,
		// whatever the body says.
		tx.executeWithoutResult(s -> requireBookable(access.requireOwned(restaurantId, actor)));
		Request request = validate(in, idempotencyKey);
		String hash = idempotencyKey == null ? null : hash(restaurantId, request);
		if (idempotencyKey != null) {
			Optional<Created> replay = replay(actor, idempotencyKey, hash);
			if (replay.isPresent()) {
				return replay.get();
			}
		}
		return attempts.run(() -> attempt(actor, restaurantId, request, idempotencyKey, hash),
				message -> message.contains("reservations_owner_idempotency_key")
						? replay(actor, idempotencyKey, hash) : Optional.empty());
	}

	/** One attempt in one transaction (SPEC-010 §2.2 steps 2–6). */
	private Created attempt(Actor actor, UUID restaurantId, Request request, String key, String hash) {
		Instant now = clock.instant();
		if (key != null) {
			// A concurrent request with the same key may have committed since the check above.
			Optional<ReservationRow> existing = reservations.findByOwnerIdempotencyKey(actor.userId(), key);
			if (existing.isPresent()) {
				return replayOf(existing.get(), hash);
			}
		}
		Restaurant restaurant = access.requireOwned(restaurantId, actor);
		requireBookable(restaurant);
		BookingSettings settings = restaurant.getBookingSettings();
		ZoneId zone = ZoneId.of(restaurant.getTimeZone());
		Instant start = request.startsAt();
		List<FieldError> errors = new ArrayList<>();
		if (request.partySize() < settings.partySizeMin() || request.partySize() > settings.partySizeMax()) {
			errors.add(new FieldError("partySize", "must be from " + settings.partySizeMin() + " to "
					+ settings.partySizeMax() + " for this restaurant"));
		}
		LocalDate date = LocalDate.ofInstant(start, zone);
		OwnerBookingRules.startProblem(start, zone, settings.horizonDays(), availability.hours(restaurant, date), now)
				.ifPresent(problem -> errors.add(new FieldError("startsAt", problem)));
		List<TableInfo> tables = availability.tableInfos(restaurant);
		TableInfo chosen = null;
		if (request.tableId() != null) {
			chosen = tables.stream().filter(t -> t.id().equals(request.tableId())).findFirst().orElse(null);
			if (chosen == null) {
				errors.add(new FieldError("tableId", "is not a table of this restaurant"));
			}
			else if (!chosen.active()) {
				errors.add(new FieldError("tableId", "is not active"));
			}
			else if (!chosen.fits(request.partySize())) {
				errors.add(new FieldError("tableId", "seats " + chosen.minCapacity() + " to " + chosen.capacity()
						+ " guests, not " + request.partySize()));
			}
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		Instant end = start.plus(Duration.ofMinutes(settings.durationMinutes()));
		Instant blockedUntil = end.plus(Duration.ofMinutes(settings.bufferMinutes()));
		// With a chosen table only that table is tried: a busy table is a conflict, never a silent switch (§5).
		TableInfo table = TableAllocator.choose(chosen == null ? tables : List.of(chosen), request.partySize(), start,
				blockedUntil, reservations.blocks(restaurant.getId(), start, blockedUntil))
				.orElseThrow(BookingAttempts::slotUnavailable);
		UUID id = UUID.randomUUID();
		reservations.insert(new NewReservation(id, ReservationReference.next(), restaurant.getId(), table.id(), null,
				request.partySize(), start, end, blockedUntil, restaurant.getTimeZone(), request.guestName(),
				request.guestPhone(), request.notes(), key, hash, now, request.source(), actor.userId()));
		// No guest name, phone or notes in the audit details (NFR-008).
		audit.record(actor, AuditAction.RESERVATION_CREATED, OwnerReservationService.TARGET, id, restaurant.getId(),
				Map.of("source", request.source().name(), "partySize", request.partySize()));
		return new Created(OwnerReservationView.of(reservations.findForRestaurant(restaurant.getId(), id, false)
				.orElseThrow()), false);
	}

	private static void requireBookable(Restaurant restaurant) {
		if (restaurant.getStatus() != RestaurantStatus.APPROVED) {
			throw new ApiException(ErrorCode.RESTAURANT_NOT_PUBLISHED,
					"Bookings can be entered only for a published restaurant.");
		}
	}

	private Optional<Created> replay(Actor actor, String key, String hash) {
		return tx.execute(s -> reservations.findByOwnerIdempotencyKey(actor.userId(), key).map(e -> replayOf(e, hash)));
	}

	private static Created replayOf(ReservationRow existing, String hash) {
		if (!existing.requestHash().equals(hash)) {
			throw new ApiException(ErrorCode.IDEMPOTENCY_KEY_REUSED,
					"This Idempotency-Key was already used for a different booking.");
		}
		return new Created(OwnerReservationView.of(existing), true);
	}

	private static Request validate(OwnerBookingInput in, String key) {
		List<FieldError> errors = new ArrayList<>();
		if (key != null && !ReservationService.IDEMPOTENCY_KEY.matcher(key).matches()) {
			errors.add(new FieldError("Idempotency-Key", "must be 1 to 100 characters from A-Z, a-z, 0-9, _ and -"));
		}
		if (in == null) {
			errors.add(new FieldError("source", "is required"));
			throw ApiException.validation(errors);
		}
		ReservationSource source = null;
		if ("PHONE".equals(in.source()) || "WALK_IN".equals(in.source())) {
			source = ReservationSource.valueOf(in.source());
		}
		else {
			errors.add(new FieldError("source", "must be PHONE or WALK_IN"));
		}
		String name = in.guestName() == null ? "" : in.guestName().strip();
		if (name.isEmpty() || name.codePointCount(0, name.length()) > MAX_NAME) {
			errors.add(new FieldError("guestName", "must be 1 to " + MAX_NAME + " characters"));
		}
		String phone = in.guestPhone() == null || in.guestPhone().isBlank() ? null : in.guestPhone().strip();
		if (phone != null && !PHONE.matcher(phone).matches()) {
			errors.add(new FieldError("guestPhone", "must be 8 to 20 digits, optionally starting with +"));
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
				errors.add(new FieldError("startsAt",
						"must be an ISO-8601 date-time with an offset, e.g. 2027-01-15T19:00:00+07:00"));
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
		if (notes != null && notes.codePointCount(0, notes.length()) > ReservationService.MAX_NOTES) {
			errors.add(new FieldError("notes", "must be at most " + ReservationService.MAX_NOTES + " characters"));
		}
		UUID tableId = null;
		if (in.tableId() != null) {
			try {
				tableId = UUID.fromString(in.tableId());
			}
			catch (IllegalArgumentException ex) {
				errors.add(new FieldError("tableId", "must be a table id"));
			}
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		return new Request(source, name, phone, startsAt, partySize, notes, tableId);
	}

	private static String hash(UUID restaurantId, Request r) {
		String canonical = String.join("|", restaurantId.toString(), r.source().name(), r.guestName(),
				String.valueOf(r.guestPhone()), r.startsAt().toString(), String.valueOf(r.partySize()),
				String.valueOf(r.notes()), String.valueOf(r.tableId()));
		try {
			return HexFormat.of().formatHex(
					MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8)));
		}
		catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException(ex);
		}
	}
}
