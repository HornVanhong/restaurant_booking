package com.restaurantbooking.api.restaurant.domain;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.SortedSet;
import java.util.TreeSet;

/**
 * Overlap rules of SPEC-002 §2.5. Weekly intervals live on a circle of 7 × 24 h, so an overnight interval on
 * Sunday continues into Monday. Touching intervals (14:00–17:00 and 17:00–22:00) do not overlap.
 */
public final class OpeningHoursRules {

	public static final int MAX_INTERVALS_PER_DAY = 3;
	private static final int DAY = 24 * 60;
	private static final int WEEK = 7 * DAY;

	private OpeningHoursRules() {
	}

	/** Indexes of weekly intervals that overlap another interval. */
	public static SortedSet<Integer> weeklyOverlaps(List<WeeklyInterval> intervals) {
		List<int[]> segments = new ArrayList<>(); // {start, end, index}
		for (int i = 0; i < intervals.size(); i++) {
			WeeklyInterval w = intervals.get(i);
			int start = (w.day() - 1) * DAY + minutes(w.opens());
			int end = start + duration(w.opens(), w.closes());
			if (end <= WEEK) {
				segments.add(new int[] { start, end, i });
			}
			else {
				segments.add(new int[] { start, WEEK, i });
				segments.add(new int[] { 0, end - WEEK, i });
			}
		}
		return overlapping(segments);
	}

	/** Indexes of intervals of one date that overlap each other (the overnight tail is not wrapped). */
	public static SortedSet<Integer> dailyOverlaps(List<DailyInterval> intervals) {
		List<int[]> segments = new ArrayList<>();
		for (int i = 0; i < intervals.size(); i++) {
			DailyInterval d = intervals.get(i);
			int start = minutes(d.opens());
			segments.add(new int[] { start, start + duration(d.opens(), d.closes()), i });
		}
		return overlapping(segments);
	}

	static int duration(LocalTime opens, LocalTime closes) {
		int open = minutes(opens);
		int close = minutes(closes);
		return close > open ? close - open : DAY - open + close;
	}

	private static int minutes(LocalTime time) {
		return time.getHour() * 60 + time.getMinute();
	}

	private static SortedSet<Integer> overlapping(List<int[]> segments) {
		SortedSet<Integer> result = new TreeSet<>();
		for (int a = 0; a < segments.size(); a++) {
			for (int b = a + 1; b < segments.size(); b++) {
				int[] x = segments.get(a);
				int[] y = segments.get(b);
				if (x[2] != y[2] && x[0] < y[1] && y[0] < x[1]) {
					result.add(x[2]);
					result.add(y[2]);
				}
			}
		}
		return result;
	}
}
