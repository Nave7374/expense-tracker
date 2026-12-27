package com.expensetracker.dashboard;

import com.expensetracker.transaction.TransactionDtos;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class DashboardDtos {
    private DashboardDtos() {}

    public record CategoryAmount(Long categoryId, String categoryName, BigDecimal amount, BigDecimal percent) {}

    public record Summary(LocalDate from, LocalDate to, BigDecimal totalIncome, BigDecimal totalExpense, BigDecimal net,
                          List<CategoryAmount> expenseByCategory, List<TransactionDtos.Response> recentTransactions) {}
}
