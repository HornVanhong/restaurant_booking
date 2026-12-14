package com.restaurantbooking.api.booking.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.restaurantbooking.api.booking.domain.TableAllocator.Block;
import com.restaurantbooking.api.booking.domain.TableAllocator.TableInfo;

/** TC-075: D-001 single-table allocation and half-open blocking (SPEC-003 §2.5). */
class TableAllocatorTest {

	private static final TableInfo A2 = table("A", 1, 2);
	private static final TableInfo B4 = table("B", 3, 4);
	private static final TableInfo C4 = table("C", 1, 4);
	private static final TableInfo D6 = table("D", 1, 6);
	private static final List<TableInfo> TABLES = List.of(D6, C4, B4, A2);

	private static final Instant T1800 = Instant.parse("2027-01-15T11:00:00Z");
	private static final Instant T1930 = Instant.parse("2027-01-15T12:30:00Z");

	private static TableInfo table(String label, int min, int capacity) {
		return new TableInfo(UUID.randomUUID(), label, min, capacity, true);
	}

	private static TableInfo choose(int party, List<Block> blocks) {
		return TableAllocator.choose(TABLES, party, T1800, T1930, blocks).orElse(null);
	}

	@Test
	void smallestFittingTableIsChosen() {
		assertThat(choose(1, List.of())).isEqualTo(A2);
		assertThat(choose(2, List.of())).isEqualTo(A2);
		assertThat(choose(5, List.of())).isEqualTo(D6);
		assertThat(choose(7, List.of())).isNull();
	}

	@Test
	void minimumCapacityIsRespectedAndHigherMinimumWinsTies() {
		assertThat(choose(3, List.of())).isEqualTo(B4); // B and C both seat 4; B's minimum (3) is higher
		// A busy: party of 2 may not use B (minimum 3), so C is chosen.
		assertThat(choose(2, List.of(new Block(A2.id(), T1800, T1930)))).isEqualTo(C4);
	}

	@Test
	void labelThenIdBreakRemainingTies() {
		TableInfo t10 = table("T10", 1, 2);
		TableInfo t2 = table("t2", 1, 2);
		assertThat(TableAllocator.choose(List.of(t2, t10), 2, T1800, T1930, List.of())).contains(t10);
	}

	@Test
	void inactiveTablesAreNeverChosen() {
		TableInfo inactive = new TableInfo(UUID.randomUUID(), "A0", 1, 2, false);
		assertThat(TableAllocator.choose(List.of(inactive, C4), 2, T1800, T1930, List.of())).contains(C4);
		assertThat(TableAllocator.choose(List.of(inactive), 2, T1800, T1930, List.of())).isEmpty();
	}

	@Test
	void blocksAreHalfOpenAndIncludeTheBuffer() {
		UUID id = A2.id();
		Instant t1915 = T1930.minusSeconds(15 * 60);
		Instant t1945 = T1930.plusSeconds(15 * 60);
		Block booked = new Block(id, T1800, T1930);
		assertThat(TableAllocator.isFree(id, T1930, T1930.plusSeconds(5400), List.of(booked))).isTrue(); // back to back
		assertThat(TableAllocator.isFree(id, t1915, t1915.plusSeconds(5400), List.of(booked))).isFalse();
		Block withBuffer = new Block(id, T1800, t1945); // 15-minute buffer after 19:30
		assertThat(TableAllocator.isFree(id, T1930, T1930.plusSeconds(5400), List.of(withBuffer))).isFalse();
		assertThat(TableAllocator.isFree(id, t1945, t1945.plusSeconds(5400), List.of(withBuffer))).isTrue();
		assertThat(TableAllocator.isFree(UUID.randomUUID(), T1800, T1930, List.of(booked))).isTrue();
	}
}
