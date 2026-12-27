package com.expensetracker.savings;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public final class SavingsDtos {
    private SavingsDtos() {}

    public record GoalRequest(
            @NotBlank @Size(max = 100) String name,
            @NotNull @DecimalMin(value = "0.01", message = "must be greater than 0") @Digits(integer = 10, fraction = 2) BigDecimal targetAmount,
            @NotNull LocalDate targetDate) {}

    public record StatusRequest(@NotNull GoalStatus status) {}

    public record ContributionRequest(
            @NotNull @DecimalMin(value = "0.01", message = "must be greater than 0") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotNull LocalDate contributionDate,
            @Size(max = 255) String notes) {}

    public record GoalResponse(Long id, String name, BigDecimal targetAmount, LocalDate targetDate, GoalStatus status,
                               BigDecimal savedAmount, BigDecimal remainingAmount, BigDecimal progressPercent, Instant createdAt) {}

    public record ContributionResponse(Long id, Long goalId, BigDecimal amount, LocalDate contributionDate, String notes) {
        static ContributionResponse from(SavingsGoalContribution c) {
            return new ContributionResponse(c.getId(), c.getGoalId(), c.getAmount(), c.getContributionDate(), c.getNotes());
        }
    }
}
