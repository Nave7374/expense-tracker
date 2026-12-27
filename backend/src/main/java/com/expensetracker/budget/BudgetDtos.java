package com.expensetracker.budget;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public final class BudgetDtos {
    private BudgetDtos() {}

    public record BudgetRequest(
            @NotNull @Min(2000) @Max(2100) Integer year,
            @NotNull @Min(1) @Max(12) Integer month,
            @NotNull @DecimalMin(value = "0.01", message = "must be greater than 0")
            @Digits(integer = 10, fraction = 2) BigDecimal amount) {}

    public record CategoryBudgetRequest(
            @NotNull Long categoryId,
            @NotNull @Min(2000) @Max(2100) Integer year,
            @NotNull @Min(1) @Max(12) Integer month,
            @NotNull @DecimalMin(value = "0.01", message = "must be greater than 0")
            @Digits(integer = 10, fraction = 2) BigDecimal amount) {}

    public record BudgetUsage(int year, int month, Long budgetId, BigDecimal amount, BigDecimal spent,
                              BigDecimal remaining, BigDecimal percentUsed) {}

    public record CategoryBudgetUsage(Long id, Long categoryId, String categoryName, int year, int month,
                                      BigDecimal amount, BigDecimal spent, BigDecimal remaining, BigDecimal percentUsed) {}
}
