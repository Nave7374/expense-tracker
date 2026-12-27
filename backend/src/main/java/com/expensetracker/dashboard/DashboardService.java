package com.expensetracker.dashboard;

import com.expensetracker.common.ApiException;
import com.expensetracker.common.Money;
import com.expensetracker.dashboard.DashboardDtos.CategoryAmount;
import com.expensetracker.dashboard.DashboardDtos.Summary;
import com.expensetracker.transaction.TransactionDtos;
import com.expensetracker.transaction.TransactionRepository;
import com.expensetracker.transaction.TransactionType;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class DashboardService {

    public record Totals(BigDecimal income, BigDecimal expense) {
        /** BR-07: derived on demand, never stored or manually editable. */
        public BigDecimal net() {
            return income.subtract(expense);
        }
    }

    private final TransactionRepository transactions;

    public DashboardService(TransactionRepository transactions) {
        this.transactions = transactions;
    }

    public Summary summary(Long userId, java.time.LocalDate from, java.time.LocalDate to) {
        requireRange(from, to);
        Totals t = totals(userId, from, to);
        var recent = transactions.findByUserIdAndTxnDateBetween(userId, from, to,
                        PageRequest.of(0, 5, Sort.by(Sort.Order.desc("txnDate"), Sort.Order.desc("id"))))
                .stream().map(TransactionDtos.Response::from).toList();
        return new Summary(from, to, t.income(), t.expense(), t.net(),
                breakdown(userId, TransactionType.EXPENSE, from, to, t.expense()), recent);
    }

    public Totals totals(Long userId, java.time.LocalDate from, java.time.LocalDate to) {
        BigDecimal income = Money.ZERO;
        BigDecimal expense = Money.ZERO;
        for (var row : transactions.totalsByType(userId, from, to)) {
            if (row.getType() == TransactionType.INCOME) income = Money.orZero(row.getTotal());
            else expense = Money.orZero(row.getTotal());
        }
        return new Totals(income, expense);
    }

    public List<CategoryAmount> breakdown(Long userId, TransactionType type, java.time.LocalDate from,
                                          java.time.LocalDate to, BigDecimal total) {
        return transactions.totalsByCategory(userId, type, from, to).stream()
                .map(c -> new CategoryAmount(c.getCategoryId(), c.getCategoryName(), Money.orZero(c.getTotal()),
                        Money.percent(c.getTotal(), total)))
                .toList();
    }

    public static void requireRange(java.time.LocalDate from, java.time.LocalDate to) {
        if (from == null || to == null) throw ApiException.validation("from", "both from and to are required");
        if (to.isBefore(from)) throw ApiException.validation("to", "must not be before from");
        if (to.isAfter(from.plusYears(5))) throw ApiException.validation("to", "range must not exceed 5 years");
    }
}
