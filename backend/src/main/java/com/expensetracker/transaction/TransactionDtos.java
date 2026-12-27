package com.expensetracker.transaction;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public final class TransactionDtos {
    private TransactionDtos() {}

    public record Request(
            @NotNull TransactionType type,
            @NotNull @DecimalMin(value = "0.01", message = "must be greater than 0")
            @Digits(integer = 10, fraction = 2, message = "max 10 digits and 2 decimals") BigDecimal amount,
            @NotNull Long categoryId,
            @NotNull Long paymentMethodId,
            @NotNull LocalDate txnDate,
            @Size(max = 255) String description,
            @Size(max = 1000) String notes) {}

    public record Response(Long id, TransactionType type, BigDecimal amount, Long categoryId, String categoryName,
                           Long paymentMethodId, String paymentMethodName, LocalDate txnDate, String description,
                           String notes, Long recurringId, Instant createdAt, Instant updatedAt) {
        public static Response from(Transaction t) {
            return new Response(t.getId(), t.getType(), t.getAmount(), t.getCategory().getId(), t.getCategory().getName(),
                    t.getPaymentMethod().getId(), t.getPaymentMethod().getName(), t.getTxnDate(), t.getDescription(),
                    t.getNotes(), t.getRecurringId(), t.getCreatedAt(), t.getUpdatedAt());
        }
    }
}
