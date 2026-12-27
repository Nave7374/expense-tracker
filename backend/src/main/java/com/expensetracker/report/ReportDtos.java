package com.expensetracker.report;

import com.expensetracker.dashboard.DashboardDtos.CategoryAmount;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class ReportDtos {
    private ReportDtos() {}

    public record MonthTrend(String month, BigDecimal income, BigDecimal expense, BigDecimal net) {}

    public record BudgetVsActual(String month, BigDecimal budget, BigDecimal spent) {}

    public record Report(LocalDate from, LocalDate to, BigDecimal totalIncome, BigDecimal totalExpense, BigDecimal net,
                         List<CategoryAmount> expenseByCategory, List<CategoryAmount> incomeByCategory,
                         List<MonthTrend> monthlyTrend, List<BudgetVsActual> budgetVsActual) {}
}
