package com.expensetracker.recurring;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Pure schedule maths. Every occurrence is derived from the original start date (n-th occurrence), so a monthly
 * schedule anchored on the 31st yields 31 Jan, 28 Feb, 31 Mar... rather than drifting to the 28th forever.
 */
public final class RecurrenceCalculator {
    private RecurrenceCalculator() {}

    public static LocalDate nth(LocalDate start, Frequency f, long k) {
        return switch (f) {
            case DAILY -> start.plusDays(k);
            case WEEKLY -> start.plusWeeks(k);
            case MONTHLY -> start.plusMonths(k);
            case YEARLY -> start.plusYears(k);
        };
    }

    /** First occurrence strictly after {@code date}. */
    public static LocalDate nextAfter(LocalDate start, Frequency f, LocalDate date) {
        if (date.isBefore(start)) return start;
        long estimate = switch (f) {
            case DAILY -> ChronoUnit.DAYS.between(start, date);
            case WEEKLY -> ChronoUnit.WEEKS.between(start, date);
            case MONTHLY -> ChronoUnit.MONTHS.between(start, date);
            case YEARLY -> ChronoUnit.YEARS.between(start, date);
        };
        long k = Math.max(0, estimate - 1);
        while (!nth(start, f, k).isAfter(date)) k++;
        return nth(start, f, k);
    }
}
