package com.expensetracker.report;

import com.expensetracker.budget.BudgetService;
import com.expensetracker.budget.MonthlyBudget;
import com.expensetracker.budget.MonthlyBudgetRepository;
import com.expensetracker.common.Money;
import com.expensetracker.dashboard.DashboardService;
import com.expensetracker.report.ReportDtos.*;
import com.expensetracker.transaction.TransactionRepository;
import com.expensetracker.transaction.TransactionType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class ReportService {

    public enum Basis { CALENDAR, FINANCIAL }

    private final DashboardService dashboard;
    private final TransactionRepository transactions;
    private final MonthlyBudgetRepository budgets;
    private final BudgetService budgetService;

    public ReportService(DashboardService dashboard, TransactionRepository transactions,
                         MonthlyBudgetRepository budgets, BudgetService budgetService) {
        this.dashboard = dashboard;
        this.transactions = transactions;
        this.budgets = budgets;
        this.budgetService = budgetService;
    }

    /** Same ownership and inclusive-date rules as the transaction API (SRS 12). */
    public Report period(Long userId, LocalDate from, LocalDate to) {
        DashboardService.requireRange(from, to);
        var totals = dashboard.totals(userId, from, to);

        Map<YearMonth, BigDecimal[]> byMonth = new LinkedHashMap<>();
        for (YearMonth m = YearMonth.from(from); !m.isAfter(YearMonth.from(to)); m = m.plusMonths(1)) {
            byMonth.put(m, new BigDecimal[]{Money.ZERO, Money.ZERO});
        }
        for (var row : transactions.totalsByMonth(userId, from, to)) {
            BigDecimal[] cell = byMonth.get(YearMonth.of(row.getYr(), row.getMo()));
            if (cell == null) continue;
            cell[row.getType() == TransactionType.INCOME ? 0 : 1] = Money.orZero(row.getTotal());
        }
        List<MonthTrend> trend = byMonth.entrySet().stream()
                .map(e -> new MonthTrend(e.getKey().toString(), e.getValue()[0], e.getValue()[1],
                        e.getValue()[0].subtract(e.getValue()[1])))
                .toList();

        Map<YearMonth, BigDecimal> budgetByMonth = new HashMap<>();
        for (MonthlyBudget b : budgets.findByUserId(userId)) {
            budgetByMonth.put(YearMonth.of(b.getBudgetYear(), b.getBudgetMonth()), b.getAmount());
        }
        List<BudgetVsActual> bva = new ArrayList<>();
        for (YearMonth m : byMonth.keySet()) {
            // Budgets are calendar-month based (BR-08), so compare against the full month even for a partial range.
            bva.add(new BudgetVsActual(m.toString(), budgetByMonth.get(m),
                    budgetService.spentInMonth(userId, m.getYear(), m.getMonthValue())));
        }

        return new Report(from, to, totals.income(), totals.expense(), totals.net(),
                dashboard.breakdown(userId, TransactionType.EXPENSE, from, to, totals.expense()),
                dashboard.breakdown(userId, TransactionType.INCOME, from, to, totals.income()),
                trend, bva);
    }

    public Report yearly(Long userId, int year, Basis basis) {
        LocalDate from = basis == Basis.FINANCIAL ? LocalDate.of(year, 4, 1) : LocalDate.of(year, 1, 1);
        LocalDate to = basis == Basis.FINANCIAL ? LocalDate.of(year + 1, 3, 31) : LocalDate.of(year, 12, 31);
        return period(userId, from, to);
    }
}
