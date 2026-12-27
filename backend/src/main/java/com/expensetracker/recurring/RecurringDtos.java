package com.expensetracker.recurring;

import com.expensetracker.transaction.TransactionType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public final class RecurringDtos {
    private RecurringDtos() {}

    public record Request(
            @NotNull TransactionType type,
            @NotNull @DecimalMin(value = "0.01", message = "must be greater than 0") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotNull Long categoryId,
            @NotNull Long paymentMethodId,
            @Size(max = 255) String description,
            @NotNull Frequency frequency,
            @NotNull LocalDate startDate,
            LocalDate endDate) {}

    public record Response(Long id, TransactionType type, BigDecimal amount, Long categoryId, String categoryName,
                           Long paymentMethodId, String paymentMethodName, String description, Frequency frequency,
                           LocalDate startDate, LocalDate endDate, LocalDate nextRunDate, boolean active, Instant createdAt) {
        static Response from(RecurringTransaction r) {
            return new Response(r.getId(), r.getType(), r.getAmount(), r.getCategory().getId(), r.getCategory().getName(),
                    r.getPaymentMethod().getId(), r.getPaymentMethod().getName(), r.getDescription(), r.getFrequency(),
                    r.getStartDate(), r.getEndDate(), r.getNextRunDate(), r.isActive(), r.getCreatedAt());
        }
    }
}
