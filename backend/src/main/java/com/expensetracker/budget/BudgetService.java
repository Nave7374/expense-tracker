package com.expensetracker.budget;

import com.expensetracker.budget.BudgetDtos.*;
import com.expensetracker.category.Category;
import com.expensetracker.category.CategoryService;
import com.expensetracker.category.CategoryType;
import com.expensetracker.common.ApiException;
import com.expensetracker.common.Money;
import com.expensetracker.transaction.TransactionRepository;
import com.expensetracker.transaction.TransactionType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional(readOnly = true)
public class BudgetService {

    private final MonthlyBudgetRepository monthly;
    private final CategoryBudgetRepository categoryBudgets;
    private final TransactionRepository transactions;
    private final CategoryService categories;

    public BudgetService(MonthlyBudgetRepository monthly, CategoryBudgetRepository categoryBudgets,
                         TransactionRepository transactions, CategoryService categories) {
        this.monthly = monthly;
        this.categoryBudgets = categoryBudgets;
        this.transactions = transactions;
        this.categories = categories;
    }

    /** BR-08: spending for a calendar month = sum of EXPENSE transactions dated within that month. */
    public BigDecimal spentInMonth(Long userId, int year, int month) {
        LocalDate from = LocalDate.of(year, month, 1);
        LocalDate to = from.plusMonths(1).minusDays(1);
        return transactions.totalsByType(userId, from, to).stream()
                .filter(t -> t.getType() == TransactionType.EXPENSE)
                .map(TransactionRepository.TypeTotal::getTotal).findFirst().map(Money::orZero).orElse(Money.ZERO);
    }

    public BudgetUsage usage(Long userId, int year, int month) {
        validateMonth(year, month);
        BigDecimal spent = spentInMonth(userId, year, month);
        return monthly.findByUserIdAndBudgetYearAndBudgetMonth(userId, year, month)
                .map(b -> toUsage(b, spent))
                .orElse(new BudgetUsage(year, month, null, null, spent, null, null));
    }

    @Transactional
    public BudgetUsage upsert(Long userId, BudgetRequest req) {
        MonthlyBudget b = monthly.findByUserIdAndBudgetYearAndBudgetMonth(userId, req.year(), req.month())
                .orElseGet(() -> {
                    MonthlyBudget n = new MonthlyBudget();
                    n.setUserId(userId);
                    n.setBudgetYear(req.year());
                    n.setBudgetMonth(req.month());
                    return n;
                });
        b.setAmount(req.amount());
        b = monthly.save(b);
        return toUsage(b, spentInMonth(userId, req.year(), req.month()));
    }

    @Transactional
    public void delete(Long userId, Long id) {
        monthly.delete(monthly.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Budget")));
    }

    public List<CategoryBudgetUsage> categoryUsage(Long userId, int year, int month) {
        validateMonth(year, month);
        LocalDate from = LocalDate.of(year, month, 1);
        Map<Long, BigDecimal> spent = new HashMap<>();
        transactions.totalsByCategory(userId, TransactionType.EXPENSE, from, from.plusMonths(1).minusDays(1))
                .forEach(c -> spent.put(c.getCategoryId(), c.getTotal()));
        return categoryBudgets.findByUserIdAndBudgetYearAndBudgetMonthOrderByIdAsc(userId, year, month).stream()
                .map(b -> toUsage(b, Money.orZero(spent.get(b.getCategory().getId()))))
                .toList();
    }

    @Transactional
    public CategoryBudgetUsage upsertCategory(Long userId, CategoryBudgetRequest req) {
        Category c;
        try {
            c = categories.owned(userId, req.categoryId());
        } catch (ApiException e) {
            throw ApiException.validation("categoryId", "category not found");
        }
        if (c.getType() != CategoryType.EXPENSE) {
            throw ApiException.validation("categoryId", "only expense categories can have a budget");
        }
        CategoryBudget b = categoryBudgets
                .findByUserIdAndCategoryIdAndBudgetYearAndBudgetMonth(userId, c.getId(), req.year(), req.month())
                .orElseGet(() -> {
                    CategoryBudget n = new CategoryBudget();
                    n.setUserId(userId);
                    n.setCategory(c);
                    n.setBudgetYear(req.year());
                    n.setBudgetMonth(req.month());
                    return n;
                });
        b.setAmount(req.amount());
        b = categoryBudgets.save(b);
        LocalDate from = LocalDate.of(req.year(), req.month(), 1);
        BigDecimal spent = transactions.totalsByCategory(userId, TransactionType.EXPENSE, from, from.plusMonths(1).minusDays(1))
                .stream().filter(t -> t.getCategoryId().equals(c.getId())).map(TransactionRepository.CategoryTotal::getTotal)
                .findFirst().map(Money::orZero).orElse(Money.ZERO);
        return toUsage(b, spent);
    }

    @Transactional
    public void deleteCategory(Long userId, Long id) {
        categoryBudgets.delete(categoryBudgets.findByIdAndUserId(id, userId)
                .orElseThrow(() -> ApiException.notFound("Category budget")));
    }

    private static BudgetUsage toUsage(MonthlyBudget b, BigDecimal spent) {
        return new BudgetUsage(b.getBudgetYear(), b.getBudgetMonth(), b.getId(), b.getAmount(), spent,
                b.getAmount().subtract(spent), Money.percent(spent, b.getAmount()));
    }

    private static CategoryBudgetUsage toUsage(CategoryBudget b, BigDecimal spent) {
        return new CategoryBudgetUsage(b.getId(), b.getCategory().getId(), b.getCategory().getName(), b.getBudgetYear(),
                b.getBudgetMonth(), b.getAmount(), spent, b.getAmount().subtract(spent), Money.percent(spent, b.getAmount()));
    }

    private static void validateMonth(int year, int month) {
        if (month < 1 || month > 12) throw ApiException.validation("month", "must be between 1 and 12");
        if (year < 2000 || year > 2100) throw ApiException.validation("year", "out of supported range");
    }
}
