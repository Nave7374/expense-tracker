package com.expensetracker.recurring;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class RecurrenceCalculatorTest {

    @Test
    void monthlyAnchoredOn31stClampsToMonthEndWithoutDrifting() {
        LocalDate start = LocalDate.of(2026, 1, 31);
        LocalDate feb = RecurrenceCalculator.nextAfter(start, Frequency.MONTHLY, start);
        LocalDate mar = RecurrenceCalculator.nextAfter(start, Frequency.MONTHLY, feb);
        assertThat(feb).isEqualTo(LocalDate.of(2026, 2, 28));
        assertThat(mar).isEqualTo(LocalDate.of(2026, 3, 31));   // anchor day is preserved
    }

    @Test
    void nextAfterIsStrictlyAfterAndNeverBeforeStart() {
        LocalDate start = LocalDate.of(2026, 5, 10);
        assertThat(RecurrenceCalculator.nextAfter(start, Frequency.WEEKLY, LocalDate.of(2026, 1, 1))).isEqualTo(start);
        assertThat(RecurrenceCalculator.nextAfter(start, Frequency.WEEKLY, start)).isEqualTo(LocalDate.of(2026, 5, 17));
        assertThat(RecurrenceCalculator.nextAfter(start, Frequency.DAILY, LocalDate.of(2026, 5, 20))).isEqualTo(LocalDate.of(2026, 5, 21));
    }

    @Test
    void yearlyLeapDayFallsBackToFeb28InCommonYears() {
        LocalDate start = LocalDate.of(2024, 2, 29);
        assertThat(RecurrenceCalculator.nextAfter(start, Frequency.YEARLY, start)).isEqualTo(LocalDate.of(2025, 2, 28));
        assertThat(RecurrenceCalculator.nextAfter(start, Frequency.YEARLY, LocalDate.of(2027, 6, 1))).isEqualTo(LocalDate.of(2028, 2, 29));
    }
}
