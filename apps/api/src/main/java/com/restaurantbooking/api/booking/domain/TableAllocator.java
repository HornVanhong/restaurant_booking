package com.restaurantbooking.api.booking.domain;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * Single-table allocation of D-001 (SPEC-003 §2.5): the smallest active table that fits the party and is free for
 * the whole blocked period. Pure, unit-tested.
 */
public final class TableAllocator {

	public record TableInfo(UUID id, String label, int minCapacity, int capacity, boolean active) {

		public boolean fits(int partySize) {
			return active && minCapacity <= partySize && partySize <= capacity;
		}
	}

	/** A period during which a table is taken: {@code [start, end)}. */
	public record Block(UUID tableId, Instant start, Instant end) {
	}

	/** capacity ascending, then minCapacity descending, then label (case-insensitive), then id. */
	public static final Comparator<TableInfo> ORDER = Comparator.comparingInt(TableInfo::capacity)
			.thenComparing(Comparator.comparingInt(TableInfo::minCapacity).reversed())
			.thenComparing(t -> t.label().toLowerCase(Locale.ROOT))
			.thenComparing(TableInfo::id);

	private TableAllocator() {
	}

	/** The table to allocate for {@code [start, end)}, or empty if no fitting table is free. */
	public static Optional<TableInfo> choose(List<TableInfo> tables, int partySize, Instant start, Instant end,
			List<Block> blocks) {
		return tables.stream().filter(t -> t.fits(partySize)).sorted(ORDER)
				.filter(t -> isFree(t.id(), start, end, blocks)).findFirst();
	}

	static boolean isFree(UUID tableId, Instant start, Instant end, List<Block> blocks) {
		return blocks.stream()
				.noneMatch(b -> b.tableId().equals(tableId) && b.start().isBefore(end) && start.isBefore(b.end()));
	}
}
